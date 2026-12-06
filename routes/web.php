<?php

use App\Http\Controllers\Api\AdminAccessController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\QueueController;
use App\Http\Controllers\Api\SettingController;
use App\Http\Controllers\SpaController;
use App\Http\Middleware\EnsureAdmin;
use Illuminate\Support\Facades\Route;

// Stateful session-based JSON API for the SPA (with CSRF & cookie auth)
Route::prefix('api')->group(function (): void {
    // Public auth & display/kiosk endpoints
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:15,1');
    Route::post('/auth/logout', [AuthController::class, 'logout']);

    Route::get('/public/state', [QueueController::class, 'publicState']);
    Route::post('/public/tickets', [QueueController::class, 'issuePublic'])->middleware('throttle:40,1');

    // Authenticated endpoints (Admin & Counter Operators)
    Route::middleware('auth')->group(function (): void {
        Route::get('/state', [QueueController::class, 'state']);
        Route::post('/tickets', [QueueController::class, 'issue']);

        Route::get('/counters/{token}', [QueueController::class, 'showCounterByToken']);
        Route::post('/counters/{token}/call-next', [QueueController::class, 'callNextByToken']);
        Route::post('/counters/{token}/tickets/{ticket}/call', [QueueController::class, 'callTicketByToken']);
        Route::post('/counters/{token}/tickets/{ticket}/recall', [QueueController::class, 'recallTicketByToken']);
        Route::post('/counters/{token}/tickets/{ticket}/serve', [QueueController::class, 'serveTicketByToken']);
        Route::post('/counters/{token}/tickets/{ticket}/skip', [QueueController::class, 'skipTicketByToken']);
    });

    // Admin-only endpoints
    Route::middleware(['auth', EnsureAdmin::class])->group(function (): void {
        Route::put('/auth/admin-profile', [AuthController::class, 'updateAdminProfile']);
        Route::post('/queue/reset', [QueueController::class, 'reset']);

        Route::get('/settings', [SettingController::class, 'show']);
        Route::put('/settings', [SettingController::class, 'update']);
        Route::post('/settings/logo', [SettingController::class, 'uploadLogo']);
        Route::delete('/settings/logo', [SettingController::class, 'deleteLogo']);
        Route::post('/settings/reset-defaults', [SettingController::class, 'resetDefaults']);

        Route::get('/admin/access', [AdminAccessController::class, 'index']);
        Route::post('/admin/counters/{number}/regenerate-token', [AdminAccessController::class, 'regenerateToken'])
            ->whereNumber('number');
        Route::post('/admin/counters/regenerate-all-tokens', [AdminAccessController::class, 'regenerateAllTokens']);
        Route::put('/admin/users/{user}', [AdminAccessController::class, 'updateUser']);
    });
});

// SPA shell catch-all (injects dynamic favicon & Apple touch icons)
Route::get('/{any?}', SpaController::class)
    ->where('any', '^(?!api|storage|up).*$')
    ->name('app');
