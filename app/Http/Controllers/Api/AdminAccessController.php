<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Counter;
use App\Models\QueueSetting;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AdminAccessController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $setting = QueueSetting::current();
        $activeCounters = max(1, min(10, (int) $setting->active_counters));
        $counters = Counter::ensureAllExist();

        $admin = $request->user();

        return response()->json([
            'admin' => [
                'id' => $admin->id,
                'name' => $admin->name,
                'username' => $admin->username,
                'role' => $admin->role,
            ],
            'counters' => $counters->map(function (Counter $counter) use ($setting, $activeCounters): array {
                $operator = $counter->operator;

                return [
                    'id' => $counter->id,
                    'number' => $counter->number,
                    'name' => $setting->counterName($counter->number),
                    'access_token' => $counter->access_token,
                    'is_active' => $counter->number <= $activeCounters,
                    'operator' => $operator ? [
                        'id' => $operator->id,
                        'name' => $operator->name,
                        'username' => $operator->username,
                    ] : null,
                ];
            })->values(),
        ]);
    }

    public function regenerateToken(int $number): JsonResponse
    {
        if ($number < 1 || $number > 10) {
            return response()->json([
                'message' => 'Nomor konter tidak valid (harus 1–10).',
            ], 422);
        }

        Counter::ensureAllExist();
        $counter = Counter::query()->where('number', $number)->firstOrFail();
        $newToken = $counter->regenerateToken();
        $setting = QueueSetting::current();

        return response()->json([
            'message' => "Tautan token untuk {$setting->counterName($number)} berhasil diacak ulang. Tautan lama tidak lagi berlaku.",
            'counter' => [
                'number' => $counter->number,
                'name' => $setting->counterName($counter->number),
                'access_token' => $newToken,
            ],
        ]);
    }

    public function regenerateAllTokens(): JsonResponse
    {
        $counters = Counter::ensureAllExist();
        foreach ($counters as $counter) {
            $counter->regenerateToken();
        }

        $setting = QueueSetting::current();
        $label = trim($setting->counter_label ?: 'Konter');

        return response()->json([
            'message' => "Seluruh token tautan {$label} 1–10 berhasil diacak ulang.",
        ]);
    }

    public function updateUser(Request $request, User $user): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:100'],
            'username' => [
                'sometimes',
                'required',
                'string',
                'min:3',
                'max:60',
                'regex:/^[A-Za-z0-9._-]+$/',
                Rule::unique('users', 'username')->ignore($user->id),
            ],
            'password' => ['nullable', 'string', 'min:6', 'max:120'],
        ]);

        $updates = [];
        if (array_key_exists('name', $validated)) {
            $updates['name'] = trim($validated['name']);
        }
        if (array_key_exists('username', $validated)) {
            $updates['username'] = trim($validated['username']);
        }
        if (! empty($validated['password'])) {
            $updates['password'] = $validated['password'];
        }

        if ($updates !== []) {
            $user->update($updates);
        }

        return response()->json([
            'message' => "Akun {$user->username} berhasil diperbarui.",
            'user' => $user->fresh('counter')->toAuthPayload(QueueSetting::current()),
        ]);
    }
}
