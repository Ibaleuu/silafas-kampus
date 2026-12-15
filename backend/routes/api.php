<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\AdminReportController;
use App\Http\Controllers\Api\AdminUserController;
use App\Http\Controllers\Api\RegisterController;
use App\Http\Controllers\Api\ReportController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

// Endpoint register lama tetap tersedia.
Route::post('/register', [RegisterController::class, 'store']);

// Endpoint publik foto laporan.
Route::get('/reports/{id}/photo', [ReportController::class, 'photo'])->whereNumber('id');

// Endpoint autentikasi.
Route::prefix('auth')->group(function () {
    Route::post('/register', [RegisterController::class, 'store']);
    Route::post('/login', [AuthController::class, 'login']);
});

// Endpoint yang memerlukan token Sanctum.
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', function (Request $request) {
        return $request->user();
    });

    Route::post('/reports', [ReportController::class, 'store']);
    Route::get('/reports/my-reports', [ReportController::class, 'myReports']);
    Route::patch('/reports/{id}', [ReportController::class, 'update'])->whereNumber('id');
    Route::delete('/reports/{id}', [ReportController::class, 'destroy'])->whereNumber('id');

    // Endpoint contoh khusus Admin.
    Route::get('/admin/check', function () {
        return response()->json([
            'message' => 'Akses admin berhasil.',
        ]);
    })->middleware('admin');

    // Endpoint pengelolaan laporan & pengguna khusus Admin.
    Route::prefix('admin')->middleware('admin')->group(function () {
        Route::get('/reports', [AdminReportController::class, 'index']);
        Route::patch('/reports/{id}/status', [AdminReportController::class, 'updateStatus']);
        Route::delete('/reports/{id}', [AdminReportController::class, 'destroy'])->whereNumber('id');
        Route::get('/users', [AdminUserController::class, 'index']);
        Route::delete('/users/{id}', [AdminUserController::class, 'destroy'])->whereNumber('id');
    });
});
