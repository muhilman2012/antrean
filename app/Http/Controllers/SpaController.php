<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Api\QueueController;
use App\Models\QueueSetting;
use Illuminate\Contracts\View\View;
use Illuminate\Http\Request;

class SpaController extends Controller
{
    public function __invoke(Request $request): View
    {
        try {
            $setting = QueueSetting::current();
            $payload = $setting->toPayload();
            $publicState = app(QueueController::class)->buildPublicState();
            $user = $request->user()?->loadMissing('counter')?->toAuthPayload($setting);
        } catch (\Throwable) {
            $payload = [
                'app_title' => 'Pelayanan Terpadu',
                'app_subtitle' => 'Sistem Pemanggilan Antrian Bergilir',
                'icon_url' => '/default-icon.svg',
                'icon_type' => 'image/svg+xml',
                'shortcut_icon_url' => '/favicon-32x32.png',
                'apple_touch_icon_url' => '/apple-touch-icon.png',
                'logo_url' => null,
                'counter_label' => 'Konter',
                'counter_slug' => 'konter',
                'active_counters' => 4,
            ];
            $publicState = null;
            $user = null;
        }

        $title = $payload['app_title'] ?? 'Pelayanan Terpadu';
        $subtitle = $payload['app_subtitle'] ?? 'Sistem Pemanggilan Antrian Bergilir';
        $activeCount = max(1, min(10, (int) ($payload['active_counters'] ?? 4)));
        $activeCounterOptions = [];
        for ($i = 1; $i <= $activeCount; $i++) {
            $activeCounterOptions[] = [
                'number' => $i,
                'name' => isset($setting)
                    ? $setting->counterName($i)
                    : (($payload['counter_label'] ?? 'Konter')." {$i}"),
            ];
        }

        $bootstrap = [
            'user' => $user,
            'identity' => [
                'app_title' => $title,
                'app_subtitle' => $subtitle,
                'logo_url' => $payload['logo_url'] ?? null,
                'icon_url' => $payload['icon_url'] ?? '/default-icon.svg',
                'icon_type' => $payload['icon_type'] ?? 'image/svg+xml',
                'shortcut_icon_url' => $payload['shortcut_icon_url'] ?? '/favicon-32x32.png',
                'apple_touch_icon_url' => $payload['apple_touch_icon_url'] ?? '/apple-touch-icon.png',
                'counter_label' => $payload['counter_label'] ?? 'Konter',
                'counter_slug' => $payload['counter_slug'] ?? 'konter',
                'active_counters' => $activeCount,
                'active_counter_options' => $activeCounterOptions,
            ],
            'public_state' => $publicState,
        ];

        return view('app', [
            'appTitle' => $title,
            'appDescription' => "{$title} — {$subtitle}. Sistem manajemen pemanggilan antrian bergilir multi-konter, layar display TV, dan kios ambil nomor mandiri.",
            'iconUrl' => $payload['icon_url'] ?? '/default-icon.svg',
            'iconType' => $payload['icon_type'] ?? 'image/svg+xml',
            'shortcutIconUrl' => $payload['shortcut_icon_url'] ?? '/favicon-32x32.png',
            'appleTouchIconUrl' => $payload['apple_touch_icon_url'] ?? '/apple-touch-icon.png',
            'bootstrap' => $bootstrap,
        ]);
    }
}
