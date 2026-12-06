<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Str;

class Counter extends Model
{
    protected $fillable = [
        'number',
        'access_token',
    ];

    protected $casts = [
        'number' => 'integer',
    ];

    public function operator(): HasOne
    {
        return $this->hasOne(User::class, 'counter_id');
    }

    public static function ensureAllExist(): Collection
    {
        $existing = static::query()->orderBy('number')->get()->keyBy('number');

        for ($i = 1; $i <= 10; $i++) {
            if (! $existing->has($i)) {
                $existing[$i] = static::query()->create([
                    'number' => $i,
                    'access_token' => (string) Str::uuid(),
                ]);
            }
        }

        return static::query()->with('operator')->orderBy('number')->get();
    }

    public static function findByToken(string $token): ?self
    {
        $clean = trim($token);
        if ($clean === '' || strlen($clean) < 16) {
            return null;
        }

        return static::query()->where('access_token', $clean)->first();
    }

    public function regenerateToken(): string
    {
        $this->update([
            'access_token' => (string) Str::uuid(),
        ]);

        return $this->access_token;
    }
}
