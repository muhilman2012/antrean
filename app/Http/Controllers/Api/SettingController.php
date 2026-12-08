<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\QueueSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class SettingController extends Controller
{
    public function show(): JsonResponse
    {
        return response()->json([
            'settings' => QueueSetting::current()->toPayload(),
            'defaults' => QueueSetting::DEFAULTS,
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'app_title' => ['sometimes', 'required', 'string', 'max:120'],
            'app_subtitle' => ['sometimes', 'nullable', 'string', 'max:180'],
            'queue_prefix' => ['sometimes', 'nullable', 'string', 'max:10', 'regex:/^[A-Za-z0-9]*$/'],
            'queue_digits' => ['sometimes', 'integer', 'min:1', 'max:5'],
            'queue_start_number' => ['sometimes', 'integer', 'min:1', 'max:9999'],
            'active_counters' => ['sometimes', 'integer', 'min:1', 'max:10'],
            'counter_label' => ['sometimes', 'required', 'string', 'max:40'],
            'counter_names' => ['sometimes', 'array'],
            'counter_names.*' => ['nullable', 'string', 'max:60'],
            'ticker_text' => ['sometimes', 'nullable', 'string', 'max:500'],
            'voice_enabled' => ['sometimes', 'boolean'],
            'bell_sound' => ['sometimes', 'string', 'in:classic_chime,soft_ding,bright_triad,none'],
            'voice_style' => ['sometimes', 'string', 'in:natural,warm_female,formal_deep,calm_slow'],
            'voice_name' => ['sometimes', 'nullable', 'string', 'max:120'],
            'voice_rate' => ['sometimes', 'numeric', 'min:0.6', 'max:1.4'],
            'voice_pitch' => ['sometimes', 'numeric', 'min:0.6', 'max:1.4'],
            'display_prefs' => ['sometimes', 'array'],
            'display_prefs.theme' => ['sometimes', 'string', 'in:sand,slate,sage,dark'],
            'display_prefs.global_scale' => ['sometimes', 'integer', 'min:65', 'max:160'],
            'display_prefs.counter_title_scale' => ['sometimes', 'integer', 'min:65', 'max:160'],
            'display_prefs.ticket_code_scale' => ['sometimes', 'integer', 'min:65', 'max:160'],
            'display_prefs.ticker_scale' => ['sometimes', 'integer', 'min:65', 'max:160'],
            'display_prefs.hide_controls' => ['sometimes', 'boolean'],
        ]);

        $setting = QueueSetting::current();

        if (array_key_exists('queue_prefix', $validated)) {
            $validated['queue_prefix'] = strtoupper(trim((string) ($validated['queue_prefix'] ?? '')));
        }

        if (array_key_exists('app_subtitle', $validated)) {
            $validated['app_subtitle'] = trim((string) ($validated['app_subtitle'] ?? ''));
        }

        if (array_key_exists('voice_name', $validated)) {
            $trimmedVoice = trim((string) ($validated['voice_name'] ?? ''));
            $validated['voice_name'] = $trimmedVoice !== '' ? $trimmedVoice : null;
        }

        if (array_key_exists('counter_names', $validated)) {
            $merged = $setting->resolvedCounterNames();
            foreach ($validated['counter_names'] as $key => $value) {
                $num = (int) $key;
                if ($num >= 1 && $num <= 10) {
                    $merged[(string) $num] = trim((string) ($value ?? ''));
                }
            }
            $validated['counter_names'] = $merged;
        }

        if (array_key_exists('display_prefs', $validated)) {
            $validated['display_prefs'] = array_merge(
                $setting->resolvedDisplayPrefs(),
                $validated['display_prefs'],
            );
        }

        if (isset($validated['active_counters']) && $setting->last_rotated_counter > (int) $validated['active_counters']) {
            $validated['last_rotated_counter'] = 0;
        }

        $setting->update($validated);

        return response()->json([
            'message' => 'Pengaturan antrian berhasil disimpan.',
            'settings' => $setting->fresh()->toPayload(),
        ]);
    }

    public function uploadLogo(Request $request): JsonResponse
    {
        $request->validate([
            'logo' => ['required', 'file', 'mimes:png,jpg,jpeg,webp,svg', 'max:2048'],
        ]);

        $setting = QueueSetting::current();

        if ($setting->logo_path && Storage::disk('public')->exists($setting->logo_path)) {
            Storage::disk('public')->delete($setting->logo_path);
        }
        $this->deleteGeneratedAppleIcon();

        $file = $request->file('logo');
        $ext = strtolower($file->getClientOriginalExtension());
        if ($ext === 'svg') {
            $svgContent = (string) file_get_contents($file->getRealPath());
            if (preg_match('/<(script|foreignObject|iframe|object|embed)\b|on[a-z]+\s*=|javascript:/i', $svgContent)) {
                return response()->json([
                    'message' => 'File SVG mengandung konten aktif yang tidak diizinkan demi keamanan.',
                ], 422);
            }
        }

        $path = $file->store('logos', 'public');
        $this->generateAppleTouchIcon(Storage::disk('public')->path($path));

        $setting->update(['logo_path' => $path]);
        $setting->touch();

        return response()->json([
            'message' => 'Logo & ikon antrian berhasil diperbarui.',
            'settings' => $setting->fresh()->toPayload(),
        ]);
    }

    public function deleteLogo(): JsonResponse
    {
        $setting = QueueSetting::current();

        if ($setting->logo_path && Storage::disk('public')->exists($setting->logo_path)) {
            Storage::disk('public')->delete($setting->logo_path);
        }
        $this->deleteGeneratedAppleIcon();

        $setting->update(['logo_path' => null]);
        $setting->touch();

        return response()->json([
            'message' => 'Logo & ikon dikembalikan ke identitas default.',
            'settings' => $setting->fresh()->toPayload(),
        ]);
    }

    public function resetDefaults(): JsonResponse
    {
        $setting = QueueSetting::current();

        if ($setting->logo_path && Storage::disk('public')->exists($setting->logo_path)) {
            Storage::disk('public')->delete($setting->logo_path);
        }
        $this->deleteGeneratedAppleIcon();

        $defaults = QueueSetting::DEFAULTS;
        $defaults['counter_names'] = QueueSetting::defaultCounterNames($defaults['counter_label']);
        $defaults['display_prefs'] = QueueSetting::DEFAULT_DISPLAY_PREFS;
        $setting->update($defaults);

        return response()->json([
            'message' => 'Identitas, logo, ikon, dan format nomor dikembalikan ke pengaturan default.',
            'settings' => $setting->fresh()->toPayload(),
        ]);
    }

    private function deleteGeneratedAppleIcon(): void
    {
        if (Storage::disk('public')->exists('logos/apple-touch-icon.png')) {
            Storage::disk('public')->delete('logos/apple-touch-icon.png');
        }
    }

    private function generateAppleTouchIcon(string $sourcePath): void
    {
        if (! function_exists('imagecreatetruecolor') || ! is_file($sourcePath)) {
            return;
        }

        $ext = strtolower(pathinfo($sourcePath, PATHINFO_EXTENSION));
        $source = match ($ext) {
            'png' => @imagecreatefrompng($sourcePath),
            'jpg', 'jpeg' => @imagecreatefromjpeg($sourcePath),
            'webp' => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($sourcePath) : false,
            default => false,
        };

        if (! $source) {
            return;
        }

        $srcW = imagesx($source);
        $srcH = imagesy($source);
        if ($srcW <= 0 || $srcH <= 0) {
            imagedestroy($source);

            return;
        }

        $size = 180;
        $padding = 18;
        $maxInner = $size - ($padding * 2);
        $scale = min($maxInner / $srcW, $maxInner / $srcH);
        $dstW = max(1, (int) round($srcW * $scale));
        $dstH = max(1, (int) round($srcH * $scale));
        $dstX = (int) round(($size - $dstW) / 2);
        $dstY = (int) round(($size - $dstH) / 2);

        $canvas = imagecreatetruecolor($size, $size);
        imagealphablending($canvas, true);
        imagesavealpha($canvas, true);
        $white = imagecolorallocate($canvas, 255, 255, 255);
        imagefilledrectangle($canvas, 0, 0, $size, $size, $white);

        imagecopyresampled($canvas, $source, $dstX, $dstY, 0, 0, $dstW, $dstH, $srcW, $srcH);

        $targetPath = Storage::disk('public')->path('logos/apple-touch-icon.png');
        @imagepng($canvas, $targetPath, 6);

        imagedestroy($canvas);
        imagedestroy($source);
    }
}
