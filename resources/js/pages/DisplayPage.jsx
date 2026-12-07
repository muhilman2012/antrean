import React, { useEffect, useRef, useState } from 'react';
import {
    ArrowRight,
    Maximize2,
    Minimize2,
    Moon,
    Sun,
    Volume2,
    VolumeX,
} from 'lucide-react';
import BrandMark from '../components/BrandMark';
import { announceQueueCall, playChime } from '../lib/announcer';

export default function DisplayPage({ state }) {
    const [now, setNow] = useState(() => new Date());
    const [darkMode, setDarkMode] = useState(true);
    const [audioUnlocked, setAudioUnlocked] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [flashKey, setFlashKey] = useState(0);

    const lastAnnouncedRef = useRef(null);

    const settings = state?.settings;
    const counters = state?.counters || [];
    const latestCall = state?.latest_call;
    const callEvent = state?.call_event;
    const waiting = state?.waiting || [];
    const stats = state?.stats || {};

    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
        document.addEventListener('fullscreenchange', onFsChange);
        return () => document.removeEventListener('fullscreenchange', onFsChange);
    }, []);

    // Trigger bell + Indonesian TTS STRICTLY when server monotonic call_event.id increases.
    // Marking another counter as served/skipped never increments call_event.id, preventing phantom recalls!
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

    // Adaptive layout for 1 to 10 counters so every count looks intentional on TV screens
    const counterGridClass = (() => {
        const n = counters.length;
        if (n === 1) return 'grid-cols-1';
        if (n === 2) return 'grid-cols-1 sm:grid-cols-2';
        if (n <= 4) return 'grid-cols-2';
        if (n <= 6) return 'grid-cols-2 md:grid-cols-3';
        if (n <= 8) return 'grid-cols-2 md:grid-cols-4';
        return 'grid-cols-2 md:grid-cols-3 xl:grid-cols-5';
    })();

    const counterCodeSizeClass = (() => {
        const n = counters.length;
        if (n <= 2) return 'text-6xl xl:text-7xl';
        if (n <= 4) return 'text-5xl xl:text-6xl';
        if (n <= 6) return 'text-4xl xl:text-5xl';
        return 'text-3xl xl:text-4xl';
    })();

    const tickerText =
        settings?.ticker_text?.trim() ||
        'Selamat datang. Mohon menunggu nomor antrian Anda dipanggil pada layar display.';

    return (
        <div
            className={`flex min-h-screen flex-col transition-colors ${
                darkMode
                    ? 'bg-[#0E1012] text-[#F5F4F0]'
                    : 'bg-[#F5F4F0] text-[#141413]'
            }`}
        >
            {/* Top Civic Signage Header */}
            <header
                className={`border-b px-6 py-4 sm:px-8 ${
                    darkMode
                        ? 'border-[#23272D] bg-[#13161A]'
                        : 'border-[#DEDBD3] bg-white'
                }`}
            >
                <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-4">
                        <BrandMark
                            logoUrl={settings?.logo_url}
                            title={settings?.app_title}
                            size="lg"
                            dark={darkMode}
                        />
                        <div className="min-w-0">
                            <h1 className="truncate text-2xl font-bold tracking-tight sm:text-3xl">
                                {settings?.app_title || 'Pelayanan Terpadu'}
                            </h1>
                            <p
                                className={`truncate text-sm ${
                                    darkMode ? 'text-[#A4AAB6]' : 'text-[#595751]'
                                }`}
                            >
                                {settings?.app_subtitle || 'Sistem Pemanggilan Antrian Bergilir'}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-4">
                        <div className="text-right">
                            <p className="tabular-code text-2xl font-bold leading-none sm:text-3xl">
                                {timeStr}
                            </p>
                            <p
                                className={`mt-1 text-xs font-medium ${
                                    darkMode ? 'text-[#A4AAB6]' : 'text-[#595751]'
                                }`}
                            >
                                {dateStr}
                            </p>
                        </div>

                        <div
                            className={`flex items-center gap-1.5 border-l pl-4 ${
                                darkMode ? 'border-[#23272D]' : 'border-[#DEDBD3]'
                            }`}
                        >
                            <button
                                type="button"
                                onClick={handleToggleAudio}
                                title={
                                    audioUnlocked
                                        ? 'Suara panggilan aktif'
                                        : 'Klik untuk mengaktifkan suara panggilan'
                                }
                                className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                                    audioUnlocked
                                        ? 'border-[#B83808] bg-[#B83808] text-white'
                                        : darkMode
                                          ? 'border-[#2E343D] bg-[#1B1F25] text-[#D4D7DC] hover:border-[#F5F4F0]'
                                          : 'border-[#D4D1C8] bg-[#FAF9F6] text-[#141413] hover:border-[#141413]'
                                }`}
                            >
                                {audioUnlocked ? (
                                    <Volume2 className="h-4 w-4" />
                                ) : (
                                    <VolumeX className="h-4 w-4" />
                                )}
                                <span className="hidden sm:inline">
                                    {audioUnlocked ? 'Suara Aktif' : 'Aktifkan Suara'}
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setDarkMode((v) => !v)}
                                title={darkMode ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
                                className={`rounded border p-2 transition-colors cursor-pointer ${
                                    darkMode
                                        ? 'border-[#2E343D] bg-[#1B1F25] text-[#D4D7DC] hover:border-[#F5F4F0]'
                                        : 'border-[#D4D1C8] bg-[#FAF9F6] text-[#141413] hover:border-[#141413]'
                                }`}
                            >
                                {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                            </button>

                            <button
                                type="button"
                                onClick={handleToggleFullscreen}
                                title={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
                                className={`rounded border p-2 transition-colors cursor-pointer ${
                                    darkMode
                                        ? 'border-[#2E343D] bg-[#1B1F25] text-[#D4D7DC] hover:border-[#F5F4F0]'
                                        : 'border-[#D4D1C8] bg-[#FAF9F6] text-[#141413] hover:border-[#141413]'
                                }`}
                            >
                                {isFullscreen ? (
                                    <Minimize2 className="h-4 w-4" />
                                ) : (
                                    <Maximize2 className="h-4 w-4" />
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </header>

            {/* Main Split Board */}
            <main className="mx-auto grid w-full max-w-[1680px] flex-1 grid-cols-1 gap-6 p-6 sm:p-8 lg:grid-cols-12">
                {/* Left Hero: Current Active Call */}
                <section className="flex flex-col gap-5 lg:col-span-5">
                    <div
                        key={flashKey}
                        className={`flex flex-1 flex-col justify-between overflow-hidden rounded-xl border ${
                            flashKey > 0 ? 'animate-call-flash' : ''
                        } ${
                            darkMode
                                ? 'border-[#2B3038] bg-[#15181D]'
                                : 'border-[#141413] bg-white'
                        }`}
                    >
                        <div
                            className={`flex items-center justify-between border-b px-6 py-4 ${
                                darkMode
                                    ? 'border-[#23272D] bg-[#191D23]'
                                    : 'border-[#ECEAE2] bg-[#FAF9F6]'
                            }`}
                        >
                            <span className={`text-xs font-bold uppercase tracking-[0.18em] ${darkMode ? 'text-[#FF7A45]' : 'text-[#B83808]'}`}>
                                Nomor Antrian Dipanggil
                            </span>
                            <span
                                className={`tabular-code text-xs font-medium ${
                                    darkMode ? 'text-[#A4AAB6]' : 'text-[#595751]'
                                }`}
                            >
                                {latestCall ? `Panggilan ke-${latestCall.call_count}` : 'Menunggu'}
                            </span>
                        </div>

                        <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
                            {latestCall ? (
                                <>
                                    <div className="tabular-code text-[clamp(4.5rem,9vw,8.5rem)] font-bold leading-none tracking-tight">
                                        {latestCall.ticket_code}
                                    </div>
                                    {latestCall.notes && (
                                        <p
                                            className={`mt-4 text-lg font-medium ${
                                                darkMode ? 'text-[#A6ACB7]' : 'text-[#4C4A45]'
                                            }`}
                                        >
                                            {latestCall.notes}
                                        </p>
                                    )}
                                </>
                            ) : (
                                <>
                                    <div
                                        className={`tabular-code text-[clamp(4rem,8vw,7rem)] font-bold leading-none ${
                                            darkMode ? 'text-[#7A8291]' : 'text-[#76736C]'
                                        }`}
                                    >
                                        ---
                                    </div>
                                    <p
                                        className={`mt-4 text-sm ${
                                            darkMode ? 'text-[#A4AAB6]' : 'text-[#595751]'
                                        }`}
                                    >
                                        Belum ada nomor yang dipanggil saat ini
                                    </p>
                                </>
                            )}
                        </div>

                        <div className="flex items-center justify-between gap-4 bg-[#B83808] px-6 py-5 text-white">
                            <span className="text-xs font-bold uppercase tracking-[0.16em] text-white">
                                Silakan Menuju
                            </span>
                            <div className="flex items-center gap-2.5 text-2xl font-bold tracking-tight sm:text-3xl">
                                <ArrowRight className="h-6 w-6 shrink-0" />
                                <span>
                                    {latestCall?.counter_name ||
                                        `${settings?.counter_label || 'Konter'} —`}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Up Next Strip */}
                    <div
                        className={`flex items-center justify-between gap-4 rounded-xl border px-6 py-4 ${
                            darkMode
                                ? 'border-[#23272D] bg-[#15181D]'
                                : 'border-[#DEDBD3] bg-white'
                        }`}
                    >
                        <div>
                            <p
                                className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${
                                    darkMode ? 'text-[#A4AAB6]' : 'text-[#595751]'
                                }`}
                            >
                                Antrian Berikutnya
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                {waiting.length === 0 ? (
                                    <span
                                        className={`text-xs ${
                                            darkMode ? 'text-[#A4AAB6]' : 'text-[#595751]'
                                        }`}
                                    >
                                        Tidak ada daftar tunggu
                                    </span>
                                ) : (
                                    waiting.slice(0, 4).map((t, idx) => (
                                        <span
                                            key={t.id}
                                            className={`tabular-code rounded border px-2.5 py-1 text-sm font-bold ${
                                                idx === 0
                                                    ? darkMode
                                                        ? 'border-[#D9480F] bg-[#2A1912] text-[#FF8C5A]'
                                                        : 'border-[#D9480F] bg-[#FEF3EE] text-[#B83B0B]'
                                                    : darkMode
                                                      ? 'border-[#2A2F37] bg-[#1B1F26] text-[#D0D4DC]'
                                                      : 'border-[#DEDBD3] bg-[#FAF9F6] text-[#141413]'
                                            }`}
                                        >
                                            {t.ticket_code}
                                        </span>
                                    ))
                                )}
                            </div>
                        </div>
                        <div className="shrink-0 text-right">
                            <p
                                className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${
                                    darkMode ? 'text-[#A4AAB6]' : 'text-[#595751]'
                                }`}
                            >
                                Menunggu
                            </p>
                            <p className="tabular-code mt-0.5 text-2xl font-bold">
                                {stats.waiting ?? 0}
                            </p>
                        </div>
                    </div>
                </section>

                {/* Right Matrix: 1-10 Active Counters */}
                <section className="flex flex-col lg:col-span-7">
                    <div className="mb-3 flex items-center justify-between">
                        <p
                            className={`text-xs font-bold uppercase tracking-[0.16em] ${
                                darkMode ? 'text-[#A4AAB6]' : 'text-[#595751]'
                            }`}
                        >
                            Status {counters.length} {settings?.counter_label || 'Konter'} Aktif
                        </p>
                        <p
                            className={`tabular-code text-xs ${
                                darkMode ? 'text-[#A4AAB6]' : 'text-[#595751]'
                            }`}
                        >
                            Total dilayani: {stats.served ?? 0}
                        </p>
                    </div>

                    <div className={`grid flex-1 gap-4 ${counterGridClass}`}>
                        {counters.map((counter) => {
                            const current = counter.current_ticket;
                            const isLatest =
                                latestCall &&
                                current &&
                                latestCall.id === current.id;

                            return (
                                <div
                                    key={counter.number}
                                    className={`relative flex flex-col justify-between overflow-hidden rounded-xl border p-5 transition-colors ${
                                        isLatest
                                            ? darkMode
                                                ? 'border-[#D9480F] bg-[#1B1817]'
                                                : 'border-[#D9480F] bg-[#FFF8F5]'
                                            : darkMode
                                              ? 'border-[#23272D] bg-[#15181D]'
                                              : 'border-[#DEDBD3] bg-white'
                                    }`}
                                >
                                    {isLatest && (
                                        <span className="absolute inset-y-0 left-0 w-1.5 bg-[#D9480F]" />
                                    )}

                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <p
                                                className={`truncate text-sm font-semibold ${
                                                    isLatest
                                                        ? darkMode ? 'text-[#FF7A45]' : 'text-[#B83808]'
                                                        : darkMode
                                                          ? 'text-[#D0D4DC]'
                                                          : 'text-[#141413]'
                                                }`}
                                            >
                                                {counter.name}
                                            </p>
                                            <p
                                                className={`text-[11px] ${
                                                    darkMode ? 'text-[#A4AAB6]' : 'text-[#595751]'
                                                }`}
                                            >
                                                {current ? 'Sedang melayani' : 'Tersedia'}
                                            </p>
                                        </div>

                                        <span
                                            className={`tabular-code flex h-7 w-7 shrink-0 items-center justify-center rounded text-xs font-bold ${
                                                isLatest
                                                    ? 'bg-[#B83808] text-white'
                                                    : darkMode
                                                      ? 'bg-[#22272F] text-[#B8BEC8]'
                                                      : 'bg-[#ECEAE2] text-[#141413]'
                                            }`}
                                        >
                                            {String(counter.number).padStart(2, '0')}
                                        </span>
                                    </div>

                                    <div className="mt-5">
                                        <p
                                            className={`tabular-code font-bold leading-none ${counterCodeSizeClass} ${
                                                current
                                                    ? darkMode
                                                        ? 'text-[#F5F4F0]'
                                                        : 'text-[#141413]'
                                                    : darkMode
                                                      ? 'text-[#7A8291]'
                                                      : 'text-[#76736C]'
                                            }`}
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

            {/* Bottom Ticker Band */}
            <footer
                className={`overflow-hidden border-t py-3 ${
                    darkMode
                        ? 'border-[#23272D] bg-[#13161A] text-[#C8CCD4]'
                        : 'border-[#DEDBD3] bg-[#141413] text-[#F5F4F0]'
                }`}
            >
                <div className="ticker-track text-sm font-medium tracking-wide">
                    <span className="px-10">{tickerText}</span>
                    <span className="text-[#D9480F]">•</span>
                    <span className="px-10">{tickerText}</span>
                    <span className="text-[#D9480F]">•</span>
                    <span className="px-10">{tickerText}</span>
                    <span className="text-[#D9480F]">•</span>
                    <span className="px-10">{tickerText}</span>
                    <span className="text-[#D9480F]">•</span>
                </div>
            </footer>
        </div>
    );
}
