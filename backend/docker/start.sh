#!/usr/bin/env bash
set -e

PORT="${PORT:-10000}"

# Ensure APP_KEY is always a valid 32-byte AES-256-CBC key for Laravel
if [ -n "${APP_KEY:-}" ] && [ "${APP_KEY#base64:}" = "$APP_KEY" ] && [ ${#APP_KEY} -ne 32 ]; then
  export APP_KEY="base64:$(printf '%s' "$APP_KEY" | openssl dgst -sha256 -binary | base64)"
fi

# Configure Apache to listen on Render's dynamic PORT
sed -ri "s/Listen [0-9]+/Listen ${PORT}/g" /etc/apache2/ports.conf
sed -ri "s/<VirtualHost \*:[0-9]+>/<VirtualHost *:${PORT}>/g" /etc/apache2/sites-available/000-default.conf

# Ensure runtime directories are writable
mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache
chown -R www-data:www-data storage bootstrap/cache

# Clear stale caches, run migrations, and seed production admin account
php artisan config:clear
php artisan route:clear
php artisan storage:link --force || true
php artisan migrate --force
php artisan db:seed --class=UserSeeder --force
php artisan config:cache
php artisan route:cache

exec apache2-foreground
