<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class QueueSetting extends Model
{
    public const DEFAULT_DISPLAY_PREFS = [
        'theme' => 'sand',
        'global_scale' => 100,
        'counter_title_scale' => 100,
        'ticket_code_scale' => 100,
        'ticker_scale' => 100,
        'hide_controls' => false,
    ];

    public const DEFAULTS = [
        'app_title' => 'Pelayanan Terpadu',
        'app_subtitle' => 'Sistem Pemanggilan Antrian Bergilir',
        'logo_path' => null,
        'queue_prefix' => 'A',
        'queue_digits' => 3,
        'queue_start_number' => 1,
        'active_counters' => 4,
        'counter_label' => 'Konter',
        'ticker_text' => 'Selamat datang. Silakan ambil nomor antrian dan tunggu hingga nomor Anda dipanggil pada layar display.',
        'voice_enabled' => true,
        'bell_sound' => 'classic_chime',
        'voice_style' => 'natural',
        'voice_name' => null,
        'voice_rate' => 0.95,
        'voice_pitch' => 1.00,
        'last_rotated_counter' => 0,
    ];

    protected $fillable = [
        'app_title',
        'app_subtitle',
        'logo_path',
        'queue_prefix',
        'queue_digits',
        'queue_start_number',
        'active_counters',
        'counter_label',
        'counter_names',
        'ticker_text',
        'voice_enabled',
        'bell_sound',
        'voice_style',
        'voice_name',
        'voice_rate',
        'voice_pitch',
        'display_prefs',
        'last_rotated_counter',
        'last_call_event_id',
        'last_called_ticket_id',
    ];

    protected $casts = [
        'counter_names' => 'array',
        'display_prefs' => 'array',
        'voice_enabled' => 'boolean',
        'voice_rate' => 'float',
        'voice_pitch' => 'float',
        'queue_digits' => 'integer',
        'queue_start_number' => 'integer',
        'active_counters' => 'integer',
        'last_rotated_counter' => 'integer',
        'last_call_event_id' => 'integer',
        'last_called_ticket_id' => 'integer',
    ];

    public static function defaultCounterNames(string $label = 'Konter'): array
    {
        $names = [];
        for ($i = 1; $i <= 10; $i++) {
            $names[(string) $i] = "{$label} {$i}";
        }

        return $names;
    }

    public static function current(): self
    {
        $setting = static::query()->first();

        if (! $setting) {
            $defaults = self::DEFAULTS;
            $defaults['counter_names'] = self::defaultCounterNames($defaults['counter_label']);
            $setting = static::query()->create($defaults);
        }

        return $setting;
    }

    public function formatTicketCode(int $sequence, ?string $prefix = null, ?int $digits = null): string
    {
        $resolvedPrefix = trim((string) ($prefix ?? $this->queue_prefix));
        $resolvedDigits = max(1, min(5, $digits ?? $this->queue_digits));
        $padded = str_pad((string) $sequence, $resolvedDigits, '0', STR_PAD_LEFT);

        return $resolvedPrefix !== '' ? "{$resolvedPrefix}-{$padded}" : $padded;
    }

    public function resolvedCounterNames(): array
    {
        $stored = is_array($this->counter_names) ? $this->counter_names : [];
        $label = trim($this->counter_label ?: 'Konter');
        $resolved = [];

        for ($i = 1; $i <= 10; $i++) {
            $key = (string) $i;
            $custom = isset($stored[$key]) ? trim((string) $stored[$key]) : '';
            $resolved[$key] = $custom !== '' ? $custom : "{$label} {$i}";
        }

        return $resolved;
    }

    public function counterName(int $number): string
    {
        $names = $this->resolvedCounterNames();

        return $names[(string) $number] ?? "{$this->counter_label} {$number}";
    }

    public function counterSlug(): string
    {
        $reserved = [
            'login',
            'operator',
            'display',
            'kiosk',
            'ambil-nomor',
            'settings',
            'api',
            'storage',
            'up',
            'build',
            'audio',
        ];

        $slug = Str::slug(trim((string) ($this->counter_label ?: 'konter')));

        if ($slug === '' || in_array($slug, $reserved, true)) {
            return 'konter';
        }

        return $slug;
    }

    public function resolvedDisplayPrefs(): array
    {
        $stored = is_array($this->display_prefs) ? $this->display_prefs : [];
        $theme = in_array($stored['theme'] ?? '', ['sand', 'slate', 'sage', 'dark'], true)
            ? $stored['theme']
            : self::DEFAULT_DISPLAY_PREFS['theme'];

        $clamp = static fn ($val, $fallback) => max(65, min(160, (int) ($val ?? $fallback)));

        return [
            'theme' => $theme,
            'global_scale' => $clamp($stored['global_scale'] ?? null, self::DEFAULT_DISPLAY_PREFS['global_scale']),
            'counter_title_scale' => $clamp($stored['counter_title_scale'] ?? null, self::DEFAULT_DISPLAY_PREFS['counter_title_scale']),
            'ticket_code_scale' => $clamp($stored['ticket_code_scale'] ?? null, self::DEFAULT_DISPLAY_PREFS['ticket_code_scale']),
            'ticker_scale' => $clamp($stored['ticker_scale'] ?? null, self::DEFAULT_DISPLAY_PREFS['ticker_scale']),
            'hide_controls' => (bool) ($stored['hide_controls'] ?? false),
        ];
    }

    public function toPayload(): array
    {
        $logoUrl = null;
        $version = $this->updated_at?->timestamp ?? 1;
        $iconUrl = '/default-icon.svg';
        $iconType = 'image/svg+xml';
        $shortcutIconUrl = '/favicon-32x32.png';
        $appleTouchIconUrl = '/apple-touch-icon.png';

        if ($this->logo_path && Storage::disk('public')->exists($this->logo_path)) {
            $logoUrl = '/storage/'.ltrim($this->logo_path, '/');
            $versionedLogo = "{$logoUrl}?v={$version}";
            $ext = strtolower(pathinfo($this->logo_path, PATHINFO_EXTENSION));

            $iconUrl = $versionedLogo;
            $iconType = match ($ext) {
                'svg' => 'image/svg+xml',
                'jpg', 'jpeg' => 'image/jpeg',
                'webp' => 'image/webp',
                default => 'image/png',
            };
            $shortcutIconUrl = $versionedLogo;

            if (Storage::disk('public')->exists('logos/apple-touch-icon.png')) {
                $appleTouchIconUrl = "/storage/logos/apple-touch-icon.png?v={$version}";
            } else {
                $appleTouchIconUrl = $versionedLogo;
            }
        }

        return [
            'id' => $this->id,
            'app_title' => $this->app_title,
            'app_subtitle' => $this->app_subtitle,
            'logo_url' => $logoUrl,
            'has_custom_logo' => $logoUrl !== null,
            'icon_url' => $iconUrl,
            'icon_type' => $iconType,
            'shortcut_icon_url' => $shortcutIconUrl,
            'apple_touch_icon_url' => $appleTouchIconUrl,
            'queue_prefix' => $this->queue_prefix,
            'queue_digits' => $this->queue_digits,
            'queue_start_number' => $this->queue_start_number,
            'default_preview_code' => $this->formatTicketCode($this->queue_start_number),
            'active_counters' => max(1, min(10, (int) $this->active_counters)),
            'counter_label' => $this->counter_label,
            'counter_slug' => $this->counterSlug(),
            'counter_names' => $this->resolvedCounterNames(),
            'ticker_text' => $this->ticker_text ?? '',
            'voice_enabled' => (bool) $this->voice_enabled,
            'bell_sound' => $this->bell_sound ?: 'classic_chime',
            'voice_style' => $this->voice_style ?: 'natural',
            'voice_name' => $this->voice_name ?: '',
            'voice_rate' => (float) $this->voice_rate,
            'voice_pitch' => (float) ($this->voice_pitch ?? 1.00),
            'display_prefs' => $this->resolvedDisplayPrefs(),
            'last_rotated_counter' => (int) $this->last_rotated_counter,
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
