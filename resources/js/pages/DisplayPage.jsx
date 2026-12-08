import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    ArrowRight,
    Maximize2,
    Minimize2,
    RotateCcw,
    SlidersHorizontal,
    Volume2,
    VolumeX,
    X,
} from 'lucide-react';
import BrandMark from '../components/BrandMark';
import { announceQueueCall, playChime } from '../lib/announcer';

const LOCAL_PREFS_KEY = 'antrian_display_local_prefs';

const DEFAULT_PREFS = {
    theme: 'sand',
    global_scale: 100,
    counter_title_scale: 100,
    ticket_code_scale: 100,
    ticker_scale: 100,
    hide_controls: false,
};

// Toned anti-glare / anti-DSE themes (no harsh pure white that highlights TV shadow spots)
const DISPLAY_THEMES = {
    sand: {
        key: 'sand',
        label: 'Krem',
        swatch: '#DDD6C7',
        isDark: false,
        pageBg: 'bg-[#DDD6C7] text-[#181613]',
        headerBg: 'border-[#BFB7A6] bg-[#D4CCBC]',
        cardBg: 'border-[#BDB4A2] bg-[#E7E1D4]',
        cardActiveBg: 'border-[#B83808] bg-[#EFE5D8]',
        heroBg: 'border-[#24201B] bg-[#E7E1D4]',
        heroHeadBg: 'border-[#C5BDAE] bg-[#DCD4C4]',
        mutedText: 'text-[#433F37]',
        subtleCode: 'text-[#6E675C]',
        accentText: 'text-[#9E2E06]',
        badgeIdle: 'bg-[#CFC6B4] text-[#181613]',
        nextPillFirst: 'border-[#B83808] bg-[#F4DFD4] text-[#9E2E06]',
        nextPillOther: 'border-[#BDB4A2] bg-[#DBD3C3] text-[#181613]',
        ctrlBtn: 'border-[#B0A795] bg-[#E7E1D4] text-[#181613] hover:border-[#181613]',
        ctrlDivider: 'border-[#BFB7A6]',
        footerBg: 'border-[#181613] bg-[#211E1A] text-[#F2ECE0]',
        tickerDot: 'text-[#FF8C5A]',
    },
    slate: {
        key: 'slate',
        label: 'Abu',
        swatch: '#CFD5DD',
        isDark: false,
        pageBg: 'bg-[#CFD5DD] text-[#111827]',
        headerBg: 'border-[#AEBAC7] bg-[#C4CCD6]',
        cardBg: 'border-[#AAB6C4] bg-[#DCE1E8]',
        cardActiveBg: 'border-[#B83808] bg-[#EAE3DF]',
        heroBg: 'border-[#1F2937] bg-[#DCE1E8]',
        heroHeadBg: 'border-[#B5C0CE] bg-[#CED5DF]',
        mutedText: 'text-[#334155]',
        subtleCode: 'text-[#5C697A]',
        accentText: 'text-[#9E2E06]',
        badgeIdle: 'bg-[#BFC8D4] text-[#111827]',
        nextPillFirst: 'border-[#B83808] bg-[#F2DFD6] text-[#9E2E06]',
        nextPillOther: 'border-[#AAB6C4] bg-[#CFD6E0] text-[#111827]',
        ctrlBtn: 'border-[#9BA8B8] bg-[#DCE1E8] text-[#111827] hover:border-[#111827]',
        ctrlDivider: 'border-[#AEBAC7]',
        footerBg: 'border-[#111827] bg-[#171E29] text-[#EEF2F6]',
        tickerDot: 'text-[#FF8C5A]',
    },
    sage: {
        key: 'sage',
        label: 'Sage',
        swatch: '#CFDAD3',
        isDark: false,
        pageBg: 'bg-[#CFDAD3] text-[#122019]',
        headerBg: 'border-[#A8BBAE] bg-[#C3D1C8]',
        cardBg: 'border-[#A5B8AB] bg-[#DCE5DF]',
        cardActiveBg: 'border-[#B83808] bg-[#EAE4DC]',
        heroBg: 'border-[#1B2E24] bg-[#DCE5DF]',
        heroHeadBg: 'border-[#B0C2B6] bg-[#CEDAD2]',
        mutedText: 'text-[#2E4337]',
        subtleCode: 'text-[#566C5F]',
        accentText: 'text-[#9E2E06]',
        badgeIdle: 'bg-[#BDCBC2] text-[#122019]',
        nextPillFirst: 'border-[#B83808] bg-[#F3DFD6] text-[#9E2E06]',
        nextPillOther: 'border-[#A5B8AB] bg-[#CFDAD3] text-[#122019]',
        ctrlBtn: 'border-[#96AA9D] bg-[#DCE5DF] text-[#122019] hover:border-[#122019]',
        ctrlDivider: 'border-[#A8BBAE]',
        footerBg: 'border-[#122019] bg-[#16241C] text-[#ECF3EE]',
        tickerDot: 'text-[#FF8C5A]',
    },
    dark: {
        key: 'dark',
        label: 'Gelap',
        swatch: '#15181D',
        isDark: true,
        pageBg: 'bg-[#0E1012] text-[#F5F4F0]',
        headerBg: 'border-[#23272D] bg-[#13161A]',
        cardBg: 'border-[#262B33] bg-[#15181D]',
        cardActiveBg: 'border-[#E05219] bg-[#1E1917]',
        heroBg: 'border-[#2E343D] bg-[#15181D]',
        heroHeadBg: 'border-[#23272D] bg-[#191D23]',
        mutedText: 'text-[#B4BAC6]',
        subtleCode: 'text-[#848C9C]',
        accentText: 'text-[#FF7A45]',
        badgeIdle: 'bg-[#252B34] text-[#D7DCE4]',
        nextPillFirst: 'border-[#E05219] bg-[#2D1A12] text-[#FF8C5A]',
        nextPillOther: 'border-[#2C323B] bg-[#1C2027] text-[#E5E8EE]',
        ctrlBtn: 'border-[#2E343D] bg-[#1B1F25] text-[#E2E5EA] hover:border-[#F5F4F0]',
        ctrlDivider: 'border-[#23272D]',
        footerBg: 'border-[#23272D] bg-[#13161A] text-[#E6E9EF]',
        tickerDot: 'text-[#FF7A45]',
    },
};

const THEME_LIST = [
    DISPLAY_THEMES.sand,
    DISPLAY_THEMES.slate,
    DISPLAY_THEMES.sage,
    DISPLAY_THEMES.dark,
];

const QUICK_PRESETS = [
    {
        label: 'Laptop / vMix',
        values: {
            global_scale: 90,
            counter_title_scale: 95,
            ticket_code_scale: 95,
            ticker_scale: 95,
        },
    },
    {
        label: 'Standar',
        values: {
            global_scale: 100,
            counter_title_scale: 100,
            ticket_code_scale: 100,
            ticker_scale: 100,
        },
    },
    {
        label: 'TV 65–80"',
        values: {
            global_scale: 115,
            counter_title_scale: 120,
            ticket_code_scale: 110,
            ticker_scale: 120,
        },
    },
];

function readLocalOverrides() {
    try {
        const raw = localStorage.getItem(LOCAL_PREFS_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
        return null;
    }
}

function readQueryOverrides() {
    if (typeof window === 'undefined') return {};
    const params = new URLSearchParams(window.location.search);
    const out = {};
    const theme = params.get('theme');
    if (theme && DISPLAY_THEMES[theme]) out.theme = theme;
    const scale = Number(params.get('scale'));
    if (scale >= 65 && scale <= 160) out.global_scale = Math.round(scale);
    if (params.get('clean') === '1' || params.get('vmix') === '1') {
        out.hide_controls = true;
    }
    return out;
}

export default function DisplayPage({ state }) {
    const [now, setNow] = useState(() => new Date());
    const [localOverrides, setLocalOverrides] = useState(() => readLocalOverrides());
    const [panelOpen, setPanelOpen] = useState(false);
    const [audioUnlocked, setAudioUnlocked] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [flashKey, setFlashKey] = useState(0);

    const lastAnnouncedRef = useRef(null);
    const queryOverrides = useMemo(() => readQueryOverrides(), []);

    const settings = state?.settings;
    const counters = state?.counters || [];
    const latestCall = state?.latest_call;
    const callEvent = state?.call_event;
    const waiting = state?.waiting || [];
    const stats = state?.stats || {};

    // Merge order: defaults -> server Admin settings -> local browser override -> URL query (?clean=1)
    const prefs = useMemo(() => {
        const serverPrefs = settings?.display_prefs || {};
        return {
            ...DEFAULT_PREFS,
            ...serverPrefs,
            ...(localOverrides || {}),
            ...queryOverrides,
        };
    }, [settings?.display_prefs, localOverrides, queryOverrides]);

    const theme = DISPLAY_THEMES[prefs.theme] || DISPLAY_THEMES.sand;
    const hasLocalOverride = localOverrides !== null && Object.keys(localOverrides).length > 0;

    const updateLocalPref = (patch) => {
        setLocalOverrides((prev) => {
            const next = { ...(prev || {}), ...patch };
            try {
                localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(next));
            } catch {
                // ignore storage errors
            }
            return next;
        });
    };

    const clearLocalOverrides = () => {
        setLocalOverrides(null);
        try {
            localStorage.removeItem(LOCAL_PREFS_KEY);
        } catch {
            // ignore
        }
    };

    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
        document.addEventListener('fullscreenchange', onFsChange);
        return () => document.removeEventListener('fullscreenchange', onFsChange);
    }, []);

    useEffect(() => {
        if (!panelOpen) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') setPanelOpen(false);
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [panelOpen]);

    // Trigger bell + Indonesian TTS STRICTLY when server monotonic call_event.id increases.
    useEffect(() => {
        if (!callEvent || typeof callEvent.id !== 'number') return;

        if (lastAnnouncedRef.current === null) {
            lastAnnouncedRef.current = callEvent.id;
            return;
        }

        if (callEvent.id > lastAnnouncedRef.current) {
            lastAnnouncedRef.current = callEvent.id;
            if (callEvent.ticket_code) {
                setFlashKey((k) => k + 1);
                if (audioUnlocked && settings?.voice_enabled !== false) {
                    announceQueueCall({
                        ticketCode: callEvent.ticket_code,
                        counterName: callEvent.counter_name,
                        voiceEnabled: true,
                        bellSound: settings?.bell_sound ?? 'classic_chime',
                        voiceName: settings?.voice_name ?? '',
                        voiceRate: settings?.voice_rate ?? 0.95,
                        voicePitch: settings?.voice_pitch ?? 1.0,
                    });
                }
            }
        }
    }, [
        callEvent?.id,
        callEvent?.ticket_code,
        callEvent?.counter_name,
        audioUnlocked,
        settings?.voice_enabled,
        settings?.bell_sound,
        settings?.voice_name,
        settings?.voice_rate,
        settings?.voice_pitch,
    ]);

    const handleToggleAudio = async () => {
        if (!audioUnlocked) {
            setAudioUnlocked(true);
            await playChime(settings?.bell_sound ?? 'classic_chime');
        } else {
            setAudioUnlocked(false);
            if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
            }
        }
    };

    const handleToggleFullscreen = () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
            document.exitFullscreen?.().catch(() => {});
        }
    };

    const timeStr = now.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
    });

    const dateStr = now.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });

    const count = counters.length;
    const isHorizontalRowCards = count <= 3;

    const counterGridClass = (() => {
        if (count <= 3) return 'grid-cols-1';
        if (count === 4) return 'grid-cols-1 sm:grid-cols-2';
        if (count <= 6) return 'grid-cols-2 lg:grid-cols-3';
        if (count <= 8) return 'grid-cols-2 lg:grid-cols-4';
        return 'grid-cols-2 lg:grid-cols-5';
    })();

    // Adjustable numeric scale multipliers
    const gScale = (Number(prefs.global_scale) || 100) / 100;
    const loketScale = ((Number(prefs.counter_title_scale) || 100) / 100) * gScale;
    const codeScale = ((Number(prefs.ticket_code_scale) || 100) / 100) * gScale;
    const tickerScale = ((Number(prefs.ticker_scale) || 100) / 100) * gScale;

    // Base typography formulas (Loket title always > card ticket code at equal scale)
    const counterTitleBase = (() => {
        if (count <= 2) return 'clamp(2.8rem, 4.8vw, 5.8rem)';
        if (count === 3) return 'clamp(2.4rem, 4.1vw, 4.9rem)';
        if (count === 4) return 'clamp(2.15rem, 3.4vw, 4.2rem)';
        if (count <= 6) return 'clamp(1.85rem, 2.7vw, 3.3rem)';
        return 'clamp(1.5rem, 2.15vw, 2.6rem)';
    })();

    const counterCodeBase = (() => {
        if (count <= 2) return 'clamp(2.2rem, 3.7vw, 4.4rem)';
        if (count === 3) return 'clamp(1.9rem, 3.15vw, 3.7rem)';
        if (count === 4) return 'clamp(1.7rem, 2.65vw, 3.15rem)';
        if (count <= 6) return 'clamp(1.45rem, 2.05vw, 2.5rem)';
        return 'clamp(1.2rem, 1.65vw, 1.95rem)';
    })();

    const scaled = (expr, factor) => `calc(${expr} * ${factor.toFixed(3)})`;

    const tickerText =
        settings?.ticker_text?.trim() ||
        'Selamat datang. Mohon menunggu nomor antrian Anda dipanggil pada layar display.';

    return (
        <div className={`relative flex min-h-screen flex-col transition-colors ${theme.pageBg}`}>
            {/* Full-bleed TV Signage Header */}
            <header className={`border-b-2 px-6 py-4 lg:px-10 lg:py-5 ${theme.headerBg}`}>
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-4 lg:gap-5">
                        <BrandMark
                            logoUrl={settings?.logo_url}
                            title={settings?.app_title}
                            size="xl"
                            dark={theme.isDark}
                        />
                        <div className="min-w-0">
                            <h1
                                className="truncate font-extrabold leading-tight tracking-tight"
                                style={{
                                    fontSize: scaled('clamp(1.5rem, 2.6vw, 3.1rem)', gScale),
                                }}
                            >
                                {settings?.app_title || 'Pelayanan Terpadu'}
                            </h1>
                            <p
                                className={`mt-0.5 truncate font-semibold ${theme.mutedText}`}
                                style={{
                                    fontSize: scaled('clamp(0.875rem, 1.25vw, 1.45rem)', gScale),
                                }}
                            >
                                {settings?.app_subtitle || 'Sistem Pemanggilan Antrian Bergilir'}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 lg:gap-6">
                        <div className="text-right">
                            <p
                                className="tabular-code font-extrabold leading-none"
                                style={{
                                    fontSize: scaled('clamp(1.75rem, 2.6vw, 3.1rem)', gScale),
                                }}
                            >
                                {timeStr}
                            </p>
                            <p
                                className={`mt-1 font-semibold ${theme.mutedText}`}
                                style={{
                                    fontSize: scaled('clamp(0.8rem, 1.05vw, 1.25rem)', gScale),
                                }}
                            >
                                {dateStr}
                            </p>
                        </div>

                        {!prefs.hide_controls ? (
                            <div
                                className={`flex flex-wrap items-center gap-2 border-l-2 pl-4 lg:pl-5 ${theme.ctrlDivider}`}
                            >
                                {/* 4-Theme Swatch Switcher */}
                                <div
                                    role="group"
                                    aria-label="Tema Warna Layar"
                                    className={`flex items-center gap-1 rounded-md border p-1 ${theme.ctrlBtn}`}
                                >
                                    {THEME_LIST.map((t) => {
                                        const active = prefs.theme === t.key;
                                        return (
                                            <button
                                                key={t.key}
                                                type="button"
                                                onClick={() => updateLocalPref({ theme: t.key })}
                                                title={`Tema ${t.label}`}
                                                className={`inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-bold transition-colors cursor-pointer ${
                                                    active
                                                        ? 'bg-[#141413] text-white'
                                                        : 'opacity-80 hover:opacity-100'
                                                }`}
                                            >
                                                <span
                                                    aria-hidden="true"
                                                    className="h-3 w-3 rounded-full border border-black/30"
                                                    style={{ backgroundColor: t.swatch }}
                                                />
                                                <span className="hidden xl:inline">{t.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setPanelOpen((v) => !v)}
                                    title="Sesuaikan ukuran teks & tampilan layar"
                                    className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-bold transition-colors sm:text-sm cursor-pointer ${
                                        panelOpen
                                            ? 'border-[#141413] bg-[#141413] text-white'
                                            : theme.ctrlBtn
                                    }`}
                                >
                                    <SlidersHorizontal className="h-4 w-4" />
                                    <span className="hidden md:inline">Atur Ukuran</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={handleToggleAudio}
                                    title={
                                        audioUnlocked
                                            ? 'Suara panggilan aktif'
                                            : 'Klik untuk mengaktifkan suara panggilan'
                                    }
                                    className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-bold transition-colors sm:text-sm cursor-pointer ${
                                        audioUnlocked
                                            ? 'border-[#B83808] bg-[#B83808] text-white'
                                            : theme.ctrlBtn
                                    }`}
                                >
                                    {audioUnlocked ? (
                                        <Volume2 className="h-4 w-4 sm:h-5 sm:w-5" />
                                    ) : (
                                        <VolumeX className="h-4 w-4 sm:h-5 sm:w-5" />
                                    )}
                                    <span className="hidden sm:inline">
                                        {audioUnlocked ? 'Suara Aktif' : 'Aktifkan Suara'}
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={handleToggleFullscreen}
                                    title={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
                                    aria-label={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
                                    className={`rounded-md border p-2 transition-colors cursor-pointer ${theme.ctrlBtn}`}
                                >
                                    {isFullscreen ? (
                                        <Minimize2 className="h-4 w-4 sm:h-5 sm:w-5" />
                                    ) : (
                                        <Maximize2 className="h-4 w-4 sm:h-5 sm:w-5" />
                                    )}
                                </button>
                            </div>
                        ) : (
                            /* Clean vMix/TV mode: discreet hover-only trigger in top-right corner */
                            <div className="fixed top-3 right-3 z-40 opacity-0 transition-opacity hover:opacity-100">
                                <button
                                    type="button"
                                    onClick={() => setPanelOpen((v) => !v)}
                                    aria-label="Buka kontrol tampilan"
                                    className="inline-flex items-center gap-1.5 rounded-md border border-[#141413] bg-[#141413]/90 px-3 py-1.5 text-xs font-semibold text-white shadow cursor-pointer"
                                >
                                    <SlidersHorizontal className="h-3.5 w-3.5" />
                                    <span>Kontrol Layar</span>
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            {/* Adjustable Display Controls Popover (for laptop / vMix / TV tuning) */}
            {panelOpen && (
                <aside
                    aria-label="Pengaturan Ukuran Layar Display"
                    className="fixed top-20 right-4 z-50 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-[#DEDBD3] bg-white text-[#141413] shadow-xl sm:right-8"
                >
                    <div className="flex items-center justify-between border-b border-[#ECEAE2] bg-[#FAF9F6] px-4 py-3">
                        <div className="flex items-center gap-2">
                            <SlidersHorizontal className="h-4 w-4 text-[#B83808]" />
                            <h2 className="text-xs font-bold uppercase tracking-wider text-[#141413]">
                                Atur Tampilan Layar
                            </h2>
                        </div>
                        <button
                            type="button"
                            onClick={() => setPanelOpen(false)}
                            aria-label="Tutup panel"
                            className="rounded p-1 text-[#595751] hover:bg-[#EAE7DF] hover:text-[#141413] cursor-pointer"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>

                    <div className="space-y-4 p-4 text-xs">
                        {/* Quick Presets */}
                        <div>
                            <p className="font-semibold text-[#4C4A45]">Preset Cepat</p>
                            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                                {QUICK_PRESETS.map((preset) => (
                                    <button
                                        key={preset.label}
                                        type="button"
                                        onClick={() => updateLocalPref(preset.values)}
                                        className="rounded border border-[#D4D1C8] bg-[#FAF9F6] px-2 py-1.5 text-[11px] font-semibold text-[#141413] hover:border-[#141413] hover:bg-white cursor-pointer"
                                    >
                                        {preset.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Theme Swatches */}
                        <div>
                            <p className="font-semibold text-[#4C4A45]">Tema Warna</p>
                            <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                                {THEME_LIST.map((t) => (
                                    <button
                                        key={t.key}
                                        type="button"
                                        onClick={() => updateLocalPref({ theme: t.key })}
                                        className={`flex items-center justify-center gap-1 rounded border px-2 py-1.5 text-[11px] font-semibold cursor-pointer ${
                                            prefs.theme === t.key
                                                ? 'border-[#141413] bg-[#141413] text-white'
                                                : 'border-[#D4D1C8] bg-[#FAF9F6] text-[#141413] hover:border-[#141413]'
                                        }`}
                                    >
                                        <span
                                            className="h-2.5 w-2.5 rounded-full border border-black/30"
                                            style={{ backgroundColor: t.swatch }}
                                        />
                                        <span>{t.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Sliders */}
                        <div className="space-y-3">
                            {[
                                {
                                    key: 'global_scale',
                                    label: 'Skala Keseluruhan',
                                    min: 70,
                                    max: 145,
                                },
                                {
                                    key: 'counter_title_scale',
                                    label: 'Ukuran Tulisan Loket',
                                    min: 70,
                                    max: 160,
                                },
                                {
                                    key: 'ticket_code_scale',
                                    label: 'Ukuran Angka Antrean',
                                    min: 70,
                                    max: 160,
                                },
                                {
                                    key: 'ticker_scale',
                                    label: 'Ukuran Running Text',
                                    min: 70,
                                    max: 160,
                                },
                            ].map((s) => (
                                <div key={s.key}>
                                    <div className="flex items-center justify-between">
                                        <span className="font-medium text-[#4C4A45]">
                                            {s.label}
                                        </span>
                                        <span className="tabular-code font-bold text-[#141413]">
                                            {prefs[s.key]}%
                                        </span>
                                    </div>
                                    <input
                                        type="range"
                                        min={s.min}
                                        max={s.max}
                                        step={5}
                                        value={prefs[s.key]}
                                        onChange={(e) =>
                                            updateLocalPref({ [s.key]: Number(e.target.value) })
                                        }
                                        className="mt-1 w-full accent-[#B83808]"
                                    />
                                </div>
                            ))}
                        </div>

                        {/* Audio + Clean Mode Toggle inside Popover (accessible even in Clean Mode) */}
                        <div className="space-y-2 border-t border-[#EFECE6] pt-3">
                            <label className="flex items-center justify-between gap-2 cursor-pointer">
                                <span className="font-medium text-[#4C4A45]">
                                    Mode Bersih vMix / TV (sembunyikan tombol)
                                </span>
                                <input
                                    type="checkbox"
                                    checked={Boolean(prefs.hide_controls)}
                                    onChange={(e) =>
                                        updateLocalPref({ hide_controls: e.target.checked })
                                    }
                                    className="h-4 w-4 accent-[#B83808]"
                                />
                            </label>

                            <div className="flex items-center gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={handleToggleAudio}
                                    className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                                        audioUnlocked
                                            ? 'border-[#B83808] bg-[#B83808] text-white'
                                            : 'border-[#D4D1C8] bg-[#FAF9F6] text-[#141413]'
                                    }`}
                                >
                                    {audioUnlocked ? (
                                        <Volume2 className="h-3.5 w-3.5" />
                                    ) : (
                                        <VolumeX className="h-3.5 w-3.5" />
                                    )}
                                    <span>{audioUnlocked ? 'Suara Aktif' : 'Aktifkan Suara'}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={clearLocalOverrides}
                                    disabled={!hasLocalOverride}
                                    title="Kembalikan ke pengaturan dari server Admin"
                                    className="inline-flex items-center gap-1 rounded border border-[#D4D1C8] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#141413] hover:border-[#141413] disabled:opacity-40 cursor-pointer"
                                >
                                    <RotateCcw className="h-3 w-3" />
                                    <span>Ikuti Server</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </aside>
            )}

            {/* Full-bleed Main Split Board */}
            <main className="grid w-full flex-1 grid-cols-1 gap-6 p-6 lg:grid-cols-12 lg:gap-8 lg:p-8">
                {/* Left Hero: Active Queue Call (5 cols) */}
                <section className="flex flex-col gap-5 lg:col-span-5">
                    <div
                        key={flashKey}
                        className={`flex flex-1 flex-col justify-between overflow-hidden rounded-2xl border-2 ${
                            flashKey > 0 ? 'animate-call-flash' : ''
                        } ${theme.heroBg}`}
                    >
                        <div
                            className={`flex items-center justify-between gap-2 border-b-2 px-6 py-4 lg:px-7 lg:py-5 ${theme.heroHeadBg}`}
                        >
                            <span
                                className={`font-extrabold uppercase tracking-[0.14em] ${theme.accentText}`}
                                style={{
                                    fontSize: scaled('clamp(0.9rem, 1.3vw, 1.5rem)', gScale),
                                }}
                            >
                                Nomor Antrian Dipanggil
                            </span>
                            <span
                                className={`tabular-code font-bold ${theme.mutedText}`}
                                style={{
                                    fontSize: scaled('clamp(0.85rem, 1.05vw, 1.25rem)', gScale),
                                }}
                            >
                                {latestCall ? `Panggilan ke-${latestCall.call_count}` : 'Menunggu'}
                            </span>
                        </div>

                        <div className="flex flex-1 flex-col items-center justify-center px-6 py-8 text-center">
                            {latestCall ? (
                                <>
                                    <div
                                        className="tabular-code font-extrabold leading-none tracking-tight"
                                        style={{
                                            fontSize: scaled(
                                                'clamp(4.75rem, 10.5vw, 12.5rem)',
                                                codeScale,
                                            ),
                                        }}
                                    >
                                        {latestCall.ticket_code}
                                    </div>
                                    {latestCall.notes && (
                                        <p
                                            className="mt-5 font-bold"
                                            style={{
                                                fontSize: scaled(
                                                    'clamp(1.35rem, 2.2vw, 2.5rem)',
                                                    gScale,
                                                ),
                                            }}
                                        >
                                            {latestCall.notes}
                                        </p>
                                    )}
                                </>
                            ) : (
                                <>
                                    <div
                                        className={`tabular-code font-extrabold leading-none ${theme.subtleCode}`}
                                        style={{
                                            fontSize: scaled(
                                                'clamp(4rem, 8.5vw, 9.5rem)',
                                                codeScale,
                                            ),
                                        }}
                                    >
                                        ---
                                    </div>
                                    <p
                                        className={`mt-4 font-semibold ${theme.mutedText}`}
                                        style={{
                                            fontSize: scaled(
                                                'clamp(1rem, 1.35vw, 1.6rem)',
                                                gScale,
                                            ),
                                        }}
                                    >
                                        Belum ada nomor yang dipanggil saat ini
                                    </p>
                                </>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-4 bg-[#B83808] px-6 py-5 text-white lg:px-7 lg:py-6">
                            <span
                                className="font-extrabold uppercase tracking-[0.14em] text-white"
                                style={{
                                    fontSize: scaled('clamp(0.9rem, 1.3vw, 1.5rem)', gScale),
                                }}
                            >
                                Silakan Menuju
                            </span>
                            <div
                                className="flex items-center gap-3 font-extrabold tracking-tight"
                                style={{
                                    fontSize: scaled('clamp(1.8rem, 3.2vw, 3.8rem)', loketScale),
                                }}
                            >
                                <ArrowRight className="h-[0.85em] w-[0.85em] shrink-0" />
                                <span>
                                    {latestCall?.counter_name ||
                                        `${settings?.counter_label || 'Konter'} —`}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Up Next Strip */}
                    <div
                        className={`flex items-center justify-between gap-4 rounded-2xl border-2 px-6 py-5 ${theme.cardBg}`}
                    >
                        <div className="min-w-0">
                            <p
                                className={`font-extrabold uppercase tracking-[0.12em] ${theme.mutedText}`}
                                style={{
                                    fontSize: scaled('clamp(0.85rem, 1.1vw, 1.25rem)', gScale),
                                }}
                            >
                                Antrian Berikutnya
                            </p>
                            <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                                {waiting.length === 0 ? (
                                    <span
                                        className={`font-semibold ${theme.mutedText}`}
                                        style={{
                                            fontSize: scaled(
                                                'clamp(0.9rem, 1.15vw, 1.3rem)',
                                                gScale,
                                            ),
                                        }}
                                    >
                                        Tidak ada daftar tunggu
                                    </span>
                                ) : (
                                    waiting.slice(0, 4).map((t, idx) => (
                                        <span
                                            key={t.id}
                                            className={`tabular-code rounded-lg border-2 px-3.5 py-1.5 font-extrabold ${
                                                idx === 0
                                                    ? theme.nextPillFirst
                                                    : theme.nextPillOther
                                            }`}
                                            style={{
                                                fontSize: scaled(
                                                    'clamp(1.15rem, 1.65vw, 2rem)',
                                                    codeScale,
                                                ),
                                            }}
                                        >
                                            {t.ticket_code}
                                        </span>
                                    ))
                                )}
                            </div>
                        </div>
                        <div className="shrink-0 text-right">
                            <p
                                className={`font-extrabold uppercase tracking-[0.12em] ${theme.mutedText}`}
                                style={{
                                    fontSize: scaled('clamp(0.85rem, 1.1vw, 1.25rem)', gScale),
                                }}
                            >
                                Menunggu
                            </p>
                            <p
                                className="tabular-code mt-1 font-extrabold leading-none"
                                style={{
                                    fontSize: scaled('clamp(1.75rem, 2.6vw, 3.1rem)', gScale),
                                }}
                            >
                                {stats.waiting ?? 0}
                            </p>
                        </div>
                    </div>
                </section>

                {/* Right Matrix: 1-10 Active Counters (7 cols) */}
                <section className="flex flex-col lg:col-span-7">
                    <div className="mb-3 flex items-center justify-between gap-3">
                        <p
                            className={`font-extrabold uppercase tracking-[0.14em] ${theme.mutedText}`}
                            style={{
                                fontSize: scaled('clamp(0.9rem, 1.25vw, 1.5rem)', gScale),
                            }}
                        >
                            Status {counters.length} {settings?.counter_label || 'Konter'} Aktif
                        </p>
                        <p
                            className={`tabular-code font-bold ${theme.mutedText}`}
                            style={{
                                fontSize: scaled('clamp(0.9rem, 1.25vw, 1.5rem)', gScale),
                            }}
                        >
                            Total dilayani: {stats.served ?? 0}
                        </p>
                    </div>

                    <div className={`grid flex-1 gap-4 lg:gap-5 ${counterGridClass}`}>
                        {counters.map((counter) => {
                            const current = counter.current_ticket;
                            const isLatest =
                                latestCall && current && latestCall.id === current.id;

                            return (
                                <div
                                    key={counter.number}
                                    className={`relative flex overflow-hidden rounded-2xl border-2 p-6 transition-colors lg:p-7 ${
                                        isHorizontalRowCards
                                            ? 'flex-col justify-between gap-4 sm:flex-row sm:items-center'
                                            : 'flex-col justify-between gap-4'
                                    } ${isLatest ? theme.cardActiveBg : theme.cardBg}`}
                                >
                                    {isLatest && (
                                        <span className="absolute inset-y-0 left-0 w-2.5 bg-[#B83808]" />
                                    )}

                                    <div className="flex min-w-0 items-center gap-4 pl-1">
                                        <span
                                            className={`tabular-code flex h-12 w-12 shrink-0 items-center justify-center rounded-lg text-lg font-extrabold sm:h-14 sm:w-14 sm:text-2xl ${
                                                isLatest
                                                    ? 'bg-[#B83808] text-white'
                                                    : theme.badgeIdle
                                            }`}
                                        >
                                            {String(counter.number).padStart(2, '0')}
                                        </span>

                                        <div className="min-w-0">
                                            <p
                                                className={`truncate font-extrabold leading-tight tracking-tight ${
                                                    isLatest ? theme.accentText : ''
                                                }`}
                                                style={{
                                                    fontSize: scaled(
                                                        counterTitleBase,
                                                        loketScale,
                                                    ),
                                                }}
                                            >
                                                {counter.name}
                                            </p>
                                            <p
                                                className={`mt-1 font-semibold ${theme.mutedText}`}
                                                style={{
                                                    fontSize: scaled(
                                                        'clamp(0.85rem, 1.15vw, 1.35rem)',
                                                        gScale,
                                                    ),
                                                }}
                                            >
                                                {current ? 'Sedang melayani' : 'Tersedia'}
                                            </p>
                                        </div>
                                    </div>

                                    <div
                                        className={
                                            isHorizontalRowCards
                                                ? 'shrink-0 sm:text-right'
                                                : 'mt-2 border-t border-black/10 pt-4'
                                        }
                                    >
                                        <p
                                            className={`tabular-code font-extrabold leading-none ${
                                                current ? '' : theme.subtleCode
                                            }`}
                                            style={{
                                                fontSize: scaled(counterCodeBase, codeScale),
                                            }}
                                        >
                                            {current ? current.ticket_code : '---'}
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>
            </main>

            {/* Enlarged Adjustable Running Text Ticker */}
            <footer className={`overflow-hidden border-t-2 py-4 lg:py-5 ${theme.footerBg}`}>
                <div
                    className="ticker-track font-bold tracking-wide"
                    style={{
                        fontSize: scaled('clamp(1.2rem, 1.75vw, 2.1rem)', tickerScale),
                    }}
                >
                    <span className="px-12">{tickerText}</span>
                    <span className={theme.tickerDot}>•</span>
                    <span className="px-12">{tickerText}</span>
                    <span className={theme.tickerDot}>•</span>
                    <span className="px-12">{tickerText}</span>
                    <span className={theme.tickerDot}>•</span>
                    <span className="px-12">{tickerText}</span>
                    <span className={theme.tickerDot}>•</span>
                </div>
            </footer>
        </div>
    );
}
