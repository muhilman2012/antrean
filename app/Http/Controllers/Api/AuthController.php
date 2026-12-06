<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Counter;
use App\Models\QueueSetting;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    public function me(Request $request): JsonResponse
    {
        $setting = QueueSetting::current();
        $user = $request->user()?->loadMissing('counter');

        $payload = $setting->toPayload();

        return response()->json([
            'authenticated' => $user !== null,
            'user' => $user?->toAuthPayload($setting),
            'identity' => [
                'app_title' => $payload['app_title'],
                'app_subtitle' => $payload['app_subtitle'],
                'logo_url' => $payload['logo_url'],
                'icon_url' => $payload['icon_url'],
                'icon_type' => $payload['icon_type'],
                'shortcut_icon_url' => $payload['shortcut_icon_url'],
                'apple_touch_icon_url' => $payload['apple_touch_icon_url'],
                'counter_label' => $payload['counter_label'],
                'active_counters' => $payload['active_counters'],
            ],
        ]);
    }

    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'username' => ['required', 'string', 'max:100'],
            'password' => ['required', 'string', 'max:120'],
            'remember' => ['nullable', 'boolean'],
            'counter_token' => ['nullable', 'string', 'max:64'],
        ]);

        $loginKey = trim($validated['username']);
        $user = User::query()
            ->with('counter')
            ->where('username', $loginKey)
            ->orWhere('email', $loginKey)
            ->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            return response()->json([
                'message' => 'Username atau password salah.',
            ], 422);
        }

        $targetCounter = null;
        if (! empty($validated['counter_token'])) {
            $targetCounter = Counter::findByToken($validated['counter_token']);
            if (! $targetCounter) {
                return response()->json([
                    'message' => 'Tautan token konter tidak valid atau sudah diacak ulang.',
                ], 404);
            }

            if (! $user->canOperateCounter($targetCounter)) {
                return response()->json([
                    'message' => 'Akun ini tidak memiliki izin untuk membuka konter pada tautan tersebut.',
                ], 403);
            }
        }

        Auth::login($user, (bool) ($validated['remember'] ?? true));
        $request->session()->regenerate();

        $setting = QueueSetting::current();
        $payload = $user->fresh('counter')->toAuthPayload($setting);

        $redirectTo = '/operator';
        if ($targetCounter) {
            $redirectTo = "/konter/{$targetCounter->access_token}";
        } elseif ($user->isCounter() && $payload['counter_token']) {
            $redirectTo = "/konter/{$payload['counter_token']}";
        }

        return response()->json([
            'message' => "Selamat datang, {$user->name}.",
            'user' => $payload,
            'redirect_to' => $redirectTo,
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json([
            'message' => 'Anda telah keluar dari sistem.',
        ]);
    }
}
