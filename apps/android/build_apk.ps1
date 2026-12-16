$ErrorActionPreference = 'Stop'

$root = "C:\Users\muham\.gemini\antigravity\scratch\silafas-kampus"
$androidDir = Join-Path $root "apps\android"
$buildDir = Join-Path $androidDir "build"
$resDir = Join-Path $androidDir "res\mipmap-xxxhdpi"
$distDir = Join-Path $root "releases"

$sdk = "$env:LOCALAPPDATA\Android\Sdk"
$buildTools = Join-Path $sdk "build-tools\36.0.0"
$androidJar = Join-Path $sdk "platforms\android-36\android.jar"
$jdkBin = "C:\Program Files\Android\Android Studio\jbr\bin"

$aapt2 = Join-Path $buildTools "aapt2.exe"
$d8 = Join-Path $buildTools "d8.bat"
$zipalign = Join-Path $buildTools "zipalign.exe"
$apksigner = Join-Path $buildTools "apksigner.bat"
$javac = Join-Path $jdkBin "javac.exe"
$jar = Join-Path $jdkBin "jar.exe"
$keytool = Join-Path $jdkBin "keytool.exe"

New-Item -ItemType Directory -Force -Path $buildDir, "$buildDir\gen", "$buildDir\classes", "$buildDir\dex", $resDir, $distDir | Out-Null

# Copy SILAFAS icon as launcher icon
Copy-Item (Join-Path $root "Frontend\public\icon-192.png") (Join-Path $resDir "ic_launcher.png") -Force

Write-Host "[1/6] Compiling Android resources..."
& $aapt2 compile --dir (Join-Path $androidDir "res") -o (Join-Path $buildDir "res.zip")
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

Write-Host "[2/6] Linking resources & manifest..."
& $aapt2 link `
  -I $androidJar `
  --manifest (Join-Path $androidDir "AndroidManifest.xml") `
  --java (Join-Path $buildDir "gen") `
  --min-sdk-version 24 `
  --target-sdk-version 35 `
  --version-code 1 `
  --version-name "1.0.0" `
  -o (Join-Path $buildDir "unsigned.apk") `
  (Join-Path $buildDir "res.zip")
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

Write-Host "[3/6] Compiling Java sources..."
$javaFiles = @(
  (Join-Path $androidDir "src\id\ac\yai\silafas\MainActivity.java"),
  (Join-Path $buildDir "gen\id\ac\yai\silafas\R.java")
)
& $javac --release 11 -classpath $androidJar -d (Join-Path $buildDir "classes") @javaFiles
if ($LASTEXITCODE -ne 0) { throw "javac failed" }

Write-Host "[4/6] Converting bytecode to DEX..."
$classFiles = Get-ChildItem (Join-Path $buildDir "classes") -Recurse -Filter "*.class" | ForEach-Object { $_.FullName }
& $d8 --min-api 24 --lib $androidJar --output (Join-Path $buildDir "dex") @classFiles
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

Write-Host "[5/6] Packaging & zipaligning APK..."
Push-Location (Join-Path $buildDir "dex")
& $jar uf (Join-Path $buildDir "unsigned.apk") classes.dex
Pop-Location
if ($LASTEXITCODE -ne 0) { throw "jar uf failed" }

& $zipalign -p -f 4 (Join-Path $buildDir "unsigned.apk") (Join-Path $buildDir "aligned.apk")
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

Write-Host "[6/6] Signing & verifying APK..."
$keystore = Join-Path $androidDir "silafas-release.jks"
if (-not (Test-Path $keystore)) {
  & $keytool -genkeypair -v `
    -keystore $keystore `
    -storepass silafas2026 `
    -keypass silafas2026 `
    -alias silafas `
    -keyalg RSA `
    -keysize 2048 `
    -validity 10000 `
    -dname "CN=SILAFAS Kampus, OU=Teknik Informatika, O=UPI YAI, L=Jakarta, C=ID"
  if ($LASTEXITCODE -ne 0) { throw "keytool failed" }
}

$finalApk = Join-Path $distDir "SILAFAS-Kampus-Android.apk"
& $apksigner sign `
  --ks $keystore `
  --ks-pass pass:silafas2026 `
  --key-pass pass:silafas2026 `
  --ks-key-alias silafas `
  --out $finalApk `
  (Join-Path $buildDir "aligned.apk")
if ($LASTEXITCODE -ne 0) { throw "apksigner sign failed" }

& $apksigner verify --print-certs $finalApk
if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed" }

Get-Item $finalApk | Select-Object FullName, Length
