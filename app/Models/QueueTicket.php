<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class QueueTicket extends Model
{
    public const STATUS_WAITING = 'waiting';
    public const STATUS_CALLING = 'calling';
    public const STATUS_SERVED = 'served';
    public const STATUS_SKIPPED = 'skipped';

    protected $fillable = [
        'session_date',
        'prefix',
        'sequence_number',
        'ticket_code',
        'counter_number',
        'status',
        'call_count',
        'called_at',
        'last_recalled_at',
        'served_at',
        'notes',
    ];

    protected $casts = [
        'session_date' => 'date:Y-m-d',
        'sequence_number' => 'integer',
        'counter_number' => 'integer',
        'call_count' => 'integer',
        'called_at' => 'datetime',
        'last_recalled_at' => 'datetime',
        'served_at' => 'datetime',
    ];

    public function toPayload(?QueueSetting $setting = null): array
    {
        return [
            'id' => $this->id,
            'session_date' => $this->session_date?->format('Y-m-d'),
            'prefix' => $this->prefix,
            'sequence_number' => $this->sequence_number,
            'ticket_code' => $this->ticket_code,
            'counter_number' => $this->counter_number,
            'counter_name' => $this->counter_number && $setting
                ? $setting->counterName($this->counter_number)
                : ($this->counter_number ? "Konter {$this->counter_number}" : null),
            'status' => $this->status,
            'call_count' => $this->call_count,
            'called_at' => $this->called_at?->toIso8601String(),
            'last_recalled_at' => $this->last_recalled_at?->toIso8601String(),
            'recall_available_at' => $this->last_recalled_at?->copy()->addSeconds(60)->toIso8601String(),
            'served_at' => $this->served_at?->toIso8601String(),
            'notes' => $this->notes,
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
