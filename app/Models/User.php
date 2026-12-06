<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

#[Fillable(['name', 'username', 'email', 'password', 'role', 'counter_id'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    public const ROLE_ADMIN = 'admin';
    public const ROLE_COUNTER = 'counter';

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    public function counter(): BelongsTo
    {
        return $this->belongsTo(Counter::class);
    }

    public function isAdmin(): bool
    {
        return $this->role === self::ROLE_ADMIN;
    }

    public function isCounter(): bool
    {
        return $this->role === self::ROLE_COUNTER;
    }

    public function canOperateCounter(Counter $counter): bool
    {
        if ($this->isAdmin()) {
            return true;
        }

        return $this->isCounter() && (int) $this->counter_id === (int) $counter->id;
    }

    public function toAuthPayload(?QueueSetting $setting = null): array
    {
        $counter = $this->counter;

        return [
            'id' => $this->id,
            'name' => $this->name,
            'username' => $this->username,
            'role' => $this->role,
            'is_admin' => $this->isAdmin(),
            'counter_number' => $counter?->number,
            'counter_token' => $counter?->access_token,
            'counter_name' => $counter
                ? ($setting ? $setting->counterName($counter->number) : "Konter {$counter->number}")
                : null,
        ];
    }
}
