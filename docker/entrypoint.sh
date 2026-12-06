#!/usr/bin/env bash
set -e

cd /var/www/html

mkdir -p storage/app/public/logos storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache
chown -R www-data:www-data storage bootstrap/cache

if [ "${DB_CONNECTION}" = "mysql" ]; then
    echo "Menunggu MySQL siap di ${DB_HOST}:${DB_PORT:-3306}..."
    until php -r "new PDO('mysql:host=' . getenv('DB_HOST') . ';port=' . (getenv('DB_PORT') ?: 3306) . ';dbname=' . getenv('DB_DATABASE'), getenv('DB_USERNAME'), getenv('DB_PASSWORD'));" 2>/dev/null; do
        sleep 2
    done
    echo "MySQL siap."
fi

php artisan storage:link --force || true
php artisan migrate --force
php artisan db:seed --class=QueueSeeder --force
php artisan config:cache
php artisan route:cache
php artisan view:cache

exec "$@"
