import React, { useEffect, useState } from 'react';
import {
    ArrowLeft,
    Check,
    Forward,
    KeyRound,
    RotateCcw,
    ShieldAlert,
    SkipForward,
    SlidersHorizontal,
    Ticket,
    Volume2,
    VolumeX,
} from 'lucide-react';
import { queueApi } from '../lib/api';
import { announceQueueCall } from '../lib/announcer';

export default function CounterDeskPage({
    counterToken,
    user,
    state,
    onStateChange,
    onNavigate,
    onToast,
    onActiveCounterResolved,
}) {
    const [resolvedCounter, setResolvedCounter] = useState(null);
    const [accessError, setAccessError] = useState(null);
    const [verifying, setVerifying] = useState(true);

    const [busyKey, setBusyKey] = useState(null);
    const [activeTab, setActiveTab] = useState('waiting');
    const [autoIssueWhenEmpty, setAutoIssueWhenEmpty] = useState(true);
    const [speakLocally, setSpeakLocally] = useState(true);
    const [noteInput, setNoteInput] = useState('');

    useEffect(() => {
        let cancelled = false;
        setVerifying(true);
        setAccessError(null);

        queueApi
            .getCounterByToken(counterToken)
            .then((res) => {
                if (cancelled) return;
                setResolvedCounter(res.counter);
                if (res.state) onStateChange(res.state);
                onActiveCounterResolved?.(res.counter?.name || null);
            })
            .catch((err) => {
                if (cancelled) return;
                setResolvedCounter(null);
                setAccessError({
                    status: err.status || 404,
                    message:
                        err.message ||
                        'Tautan token konter tidak valid atau tidak memiliki izin.',
                });
                onActiveCounterResolved?.(null);
            })
            .finally(() => {
                if (!cancelled) setVerifying(false);
            });

        return () => {
            cancelled = true;
        };
    }, [counterToken]);

    const settings = state?.settings;
    const counters = state?.counters || [];
    const waiting = state?.waiting || [];
    const skipped = state?.skipped || [];
    const recentServed = state?.recent_served || [];
    const stats = state?.stats || {};
    const activeCounterCount = settings?.active_counters || 4;

    const liveCounter = resolvedCounter
        ? counters.find((c) => c.number === resolvedCounter.number)
        : null;

    useEffect(() => {
        if (liveCounter?.name) {
            onActiveCounterResolved?.(liveCounter.name);
        }
    }, [liveCounter?.name]);

    const triggerLocalVoice = (ticket) => {
        if (!speakLocally || !settings?.voice_enabled || !ticket) return;
        announceQueueCall({
            ticketCode: ticket.ticket_code,
            counterName: ticket.counter_name,
            voiceEnabled: settings.voice_enabled,
            bellSound: settings.bell_sound ?? 'classic_chime',
            voiceName: settings.voice_name ?? '',
            voiceRate: settings.voice_rate ?? 0.95,
            voicePitch: settings.voice_pitch ?? 1.0,
        });
    };

    const runAction = async (key, fn, { announceTicket = false } = {}) => {
        setBusyKey(key);
        try {
            const res = await fn();
            if (res?.state) {
                onStateChange(res.state);
            }
            if (announceTicket && res?.ticket) {
                triggerLocalVoice(res.ticket);
            }
            if (res?.message) {
                onToast(res.message, 'success');
            }
        } catch (err) {
            if (err.status === 404 || err.status === 403) {
                setAccessError({ status: err.status, message: err.message });
            }
            onToast(err.message || 'Gagal memproses permintaan.', 'error');
        } finally {
            setBusyKey(null);
        }
    };

    const handleIssueTickets = (count = 1) => {
        runAction(`issue-${count}`, async () => {
            const res = await queueApi.issueTicket({
                count,
                notes: count === 1 ? noteInput.trim() || undefined : undefined,
            });
            if (count === 1) setNoteInput('');
            return res;
        });
    };

    if (verifying) {
        return (
            <main className="mx-auto max-w-xl px-4 py-14 sm:px-6">
                <div className="rounded-xl border border-[#DEDBD3] bg-white p-8 text-center text-xs text-[#615F59]">
                    Memverifikasi token & izin konter...
                </div>
            </main>
        );
    }

    if (accessError || !resolvedCounter) {
        return (
            <main className="mx-auto max-w-xl px-4 py-14 sm:px-6">
                <section className="rounded-xl border border-[#E5C5C1] bg-white p-8 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-[#FDF4F3] text-[#9A2E1B]">
                        <ShieldAlert className="h-6 w-6" />
                    </div>
                    <h2 className="mt-4 text-lg font-bold text-[#141413]">
                        {accessError?.status === 403
                            ? 'Akses Konter Ditolak'
                            : 'Tautan Konter Tidak Valid'}
                    </h2>
                    <p className="mt-2 text-xs leading-relaxed text-[#615F59]">
                        {accessError?.message ||
                            'Token tautan tidak ditemukan atau telah diacak ulang oleh Admin.'}
                    </p>
                    <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                        {user?.is_admin ? (
                            <button
                                type="button"
                                onClick={() => onNavigate('/operator')}
                                className="inline-flex items-center gap-1.5 rounded-md bg-[#141413] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#2B2B29] cursor-pointer"
                            >
                                <ArrowLeft className="h-3.5 w-3.5" />
                                <span>Kembali ke Daftar Konter</span>
                            </button>
                        ) : user?.counter_token ? (
                            <button
                                type="button"
                                onClick={() => onNavigate(`/konter/${user.counter_token}`)}
                                className="inline-flex items-center gap-1.5 rounded-md bg-[#B83808] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#962C05] cursor-pointer"
                            >
                                <KeyRound className="h-3.5 w-3.5" />
                                <span>Buka {user.counter_name || 'Konter Saya'}</span>
                            </button>
                        ) : null}
                    </div>
                </section>
            </main>
        );
    }

    if (!liveCounter) {
        return (
            <main className="mx-auto max-w-xl px-4 py-14 sm:px-6">
                <section className="rounded-xl border border-[#DEDBD3] bg-white p-8 text-center">
                    <span className="tabular-code inline-flex h-12 w-12 items-center justify-center rounded-lg bg-[#ECEAE2] text-base font-bold text-[#141413]">
                        {String(resolvedCounter.number).padStart(2, '0')}
                    </span>
                    <h2 className="mt-4 text-lg font-bold text-[#141413]">
                        {resolvedCounter.name} Sedang Nonaktif
                    </h2>
                    <p className="mt-2 text-xs leading-relaxed text-[#615F59]">
                        Saat ini Admin mengaktifkan{' '}
                        <span className="tabular-code font-semibold text-[#141413]">
                            1–{activeCounterCount}
                        </span>{' '}
                        konter. Hubungi Admin untuk mengaktifkan konter ini.
                    </p>
                    {user?.is_admin && (
                        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                            <button
                                type="button"
                                onClick={() => onNavigate('/operator')}
                                className="inline-flex items-center gap-1.5 rounded-md bg-[#141413] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#2B2B29] cursor-pointer"
                            >
                                <ArrowLeft className="h-3.5 w-3.5" />
                                <span>Daftar Konter</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => onNavigate('/settings')}
                                className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D1C8] bg-white px-4 py-2.5 text-xs font-semibold text-[#141413] hover:border-[#141413] cursor-pointer"
                            >
                                <SlidersHorizontal className="h-3.5 w-3.5" />
                                <span>Atur Jumlah Konter</span>
                            </button>
                        </div>
                    )}
                </section>
            </main>
        );
    }

    const counter = liveCounter;
    const current = counter.current_ticket;
    const counterServedHistory = recentServed.filter(
        (t) => t.counter_number === counter.number,
    );
    const shortToken = `${counterToken.slice(0, 8)}…${counterToken.slice(-4)}`;

    return (
        <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6">
            {/* Single-Counter Header Strip */}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    {user?.is_admin && (
                        <button
                            type="button"
                            onClick={() => onNavigate('/operator')}
                            className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D1C8] bg-white px-3 py-2 text-xs font-medium text-[#4C4A45] transition-colors hover:border-[#141413] hover:text-[#141413] cursor-pointer"
                        >
                            <ArrowLeft className="h-3.5 w-3.5" />
                            <span>Semua Konter</span>
                        </button>
                    )}

                    <div className="flex items-center gap-2.5">
                        <span className="tabular-code flex h-9 w-9 items-center justify-center rounded-md bg-[#141413] text-sm font-bold text-white">
                            {String(counter.number).padStart(2, '0')}
                        </span>
                        <div>
                            <h2 className="text-base font-bold leading-tight text-[#141413]">
                                {counter.name}
                            </h2>
                            <p className="text-[11px] text-[#615F59]">
                                Terautentikasi • Token{' '}
                                <span className="tabular-code font-medium text-[#141413]">
                                    {shortToken}
                                </span>
                            </p>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setSpeakLocally((v) => !v)}
                        title="Suara pemanggilan di browser konter ini"
                        className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                            speakLocally
                                ? 'border-[#141413] bg-[#141413] text-white'
                                : 'border-[#D4D1C8] bg-white text-[#615F59]'
                        }`}
                    >
                        {speakLocally ? (
                            <Volume2 className="h-3.5 w-3.5" />
                        ) : (
                            <VolumeX className="h-3.5 w-3.5" />
                        )}
                        <span>{speakLocally ? 'Suara Konter On' : 'Suara Bisu'}</span>
                    </button>
                </div>
            </div>

            {/* Dedicated 1-Counter Workspace */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <section className="flex flex-col gap-5 lg:col-span-7">
                    <div className="overflow-hidden rounded-xl border border-[#141413] bg-white">
                        <div className="flex items-center justify-between border-b border-[#ECEAE2] bg-[#FAF9F6] px-6 py-4">
                            <div className="flex items-center gap-2.5">
                                <span
                                    className={`h-2.5 w-2.5 rounded-full ${
                                        current ? 'bg-[#D9480F]' : 'bg-[#0F766E]'
                                    }`}
                                />
                                <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#141413]">
                                    {current ? 'Sedang Melayani' : 'Konter Siap Memanggil'}
                                </span>
                            </div>
                            <span className="tabular-code text-xs font-medium text-[#615F59]">
                                {current
                                    ? `Panggilan ke-${current.call_count}`
                                    : `${counter.served_count} selesai hari ini`}
                            </span>
                        </div>

                        <div className="px-6 py-10 text-center sm:py-12">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#615F59]">
                                Nomor Antrian di {counter.name}
                            </p>
                            <div
                                className={`tabular-code mt-3 text-[clamp(4.25rem,10vw,6.75rem)] font-bold leading-none tracking-tight ${
                                    current ? 'text-[#141413]' : 'text-[#6B6860]'
                                }`}
                            >
                                {current ? current.ticket_code : '---'}
                            </div>
                            {current?.notes ? (
                                <p className="mt-3 text-sm font-medium text-[#4C4A45]">
                                    Catatan: {current.notes}
                                </p>
                            ) : (
                                <p className="mt-3 text-xs text-[#615F59]">
                                    {waiting.length > 0 ? (
                                        <>
                                            Nomor tunggu berikutnya:{' '}
                                            <span className="tabular-code font-bold text-[#141413]">
                                                {waiting[0].ticket_code}
                                            </span>
                                        </>
                                    ) : autoIssueWhenEmpty ? (
                                        <>
                                            Daftar tunggu kosong — panggilan berikutnya akan
                                            otomatis membuat{' '}
                                            <span className="tabular-code font-bold text-[#141413]">
                                                {stats.next_preview_code}
                                            </span>
                                        </>
                                    ) : (
                                        'Belum ada nomor antrian menunggu.'
                                    )}
                                </p>
                            )}
                        </div>

                        <div className="space-y-3 border-t border-[#ECEAE2] bg-[#FAF9F6] p-6">
                            <button
                                type="button"
                                disabled={busyKey !== null}
                                onClick={() =>
                                    runAction(
                                        'call-next',
                                        () =>
                                            queueApi.callNextByToken(counterToken, {
                                                autoIssue: autoIssueWhenEmpty,
                                            }),
                                        { announceTicket: true },
                                    )
                                }
                                className="inline-flex w-full items-center justify-center gap-2.5 rounded-lg bg-[#B83808] px-5 py-4 text-base font-semibold text-white transition-colors hover:bg-[#962C05] disabled:opacity-50 cursor-pointer"
                            >
                                <Forward className="h-5 w-5" />
                                <span>Panggil Antrian Berikutnya ke {counter.name}</span>
                            </button>

                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                                <button
                                    type="button"
                                    disabled={!current || busyKey !== null}
                                    onClick={() =>
                                        runAction(
                                            `recall-${current.id}`,
                                            () =>
                                                queueApi.recallTicketByToken(
                                                    counterToken,
                                                    current.id,
                                                ),
                                            { announceTicket: true },
                                        )
                                    }
                                    className="inline-flex items-center justify-center gap-2 rounded-md border border-[#141413] bg-white px-4 py-3 text-xs font-semibold text-[#141413] transition-colors hover:bg-[#141413] hover:text-white disabled:opacity-40 cursor-pointer"
                                >
                                    <RotateCcw className="h-4 w-4" />
                                    <span>Panggil Ulang</span>
                                </button>

                                <button
                                    type="button"
                                    disabled={!current || busyKey !== null}
                                    onClick={() =>
                                        runAction(`serve-${current.id}`, () =>
                                            queueApi.serveTicketByToken(
                                                counterToken,
                                                current.id,
                                            ),
                                        )
                                    }
                                    className="inline-flex items-center justify-center gap-2 rounded-md border border-[#BBD8CE] bg-[#EDF7F4] px-4 py-3 text-xs font-semibold text-[#0F5C52] transition-colors hover:bg-[#0F766E] hover:text-white disabled:opacity-40 cursor-pointer"
                                >
                                    <Check className="h-4 w-4" />
                                    <span>Tandai Selesai</span>
                                </button>

                                <button
                                    type="button"
                                    disabled={!current || busyKey !== null}
                                    onClick={() =>
                                        runAction(`skip-${current.id}`, () =>
                                            queueApi.skipTicketByToken(
                                                counterToken,
                                                current.id,
                                            ),
                                        )
                                    }
                                    className="inline-flex items-center justify-center gap-2 rounded-md border border-[#E5D3B3] bg-[#FDF8EE] px-4 py-3 text-xs font-semibold text-[#9A5B0A] transition-colors hover:bg-[#B45309] hover:text-white disabled:opacity-40 cursor-pointer"
                                >
                                    <SkipForward className="h-4 w-4" />
                                    <span>Lewati</span>
                                </button>
                            </div>

                            <label className="flex items-center gap-2 pt-1 text-xs text-[#4C4A45] select-none cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={autoIssueWhenEmpty}
                                    onChange={(e) => setAutoIssueWhenEmpty(e.target.checked)}
                                    className="h-3.5 w-3.5 rounded border-[#BDB9AE] accent-[#141413]"
                                />
                                <span>
                                    Otomatis buat & panggil nomor baru jika daftar tunggu kosong
                                </span>
                            </label>
                        </div>
                    </div>

                    <div className="grid grid-cols-3 divide-x divide-[#EAE7DF] rounded-lg border border-[#DEDBD3] bg-white">
                        <div className="px-4 py-3.5">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#615F59]">
                                Selesai di {counter.name}
                            </p>
                            <p className="tabular-code mt-1 text-2xl font-bold text-[#0F766E]">
                                {counter.served_count}
                            </p>
                        </div>
                        <div className="px-4 py-3.5">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#615F59]">
                                Antrian Menunggu
                            </p>
                            <p className="tabular-code mt-1 text-2xl font-bold text-[#B45309]">
                                {stats.waiting ?? 0}
                            </p>
                        </div>
                        <div className="px-4 py-3.5">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#615F59]">
                                Nomor Berikutnya
                            </p>
                            <p className="tabular-code mt-1 text-2xl font-bold text-[#141413]">
                                {waiting[0]?.ticket_code || stats.next_preview_code || '---'}
                            </p>
                        </div>
                    </div>
                </section>

                <aside className="flex flex-col gap-4 lg:col-span-5">
                    <div className="rounded-lg border border-[#DEDBD3] bg-white p-4">
                        <div className="flex items-center justify-between">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#615F59]">
                                Tambah Nomor Antrian
                            </p>
                            <span className="tabular-code text-[11px] font-medium text-[#615F59]">
                                Berikutnya: {stats.next_preview_code || 'A-001'}
                            </span>
                        </div>
                        <div className="mt-2.5 flex gap-2">
                            <input
                                type="text"
                                value={noteInput}
                                onChange={(e) => setNoteInput(e.target.value)}
                                placeholder="Catatan opsional (mis. nama)..."
                                maxLength={120}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleIssueTickets(1);
                                }}
                                className="min-w-0 flex-1 rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-3 py-2 text-xs text-[#141413] placeholder:text-[#595751] focus:border-[#141413] focus:bg-white focus:outline-none"
                            />
                            <button
                                type="button"
                                disabled={busyKey !== null}
                                onClick={() => handleIssueTickets(1)}
                                className="inline-flex items-center gap-1 rounded-md bg-[#141413] px-3 py-2 text-xs font-semibold text-white hover:bg-[#2E2E2B] disabled:opacity-50 cursor-pointer"
                            >
                                <Ticket className="h-3.5 w-3.5" />
                                <span>+1</span>
                            </button>
                            <button
                                type="button"
                                disabled={busyKey !== null}
                                onClick={() => handleIssueTickets(5)}
                                title="Buat 5 nomor sekaligus"
                                className="rounded-md border border-[#D4D1C8] bg-white px-2.5 py-2 text-xs font-semibold text-[#141413] hover:border-[#141413] disabled:opacity-50 cursor-pointer"
                            >
                                +5
                            </button>
                        </div>
                    </div>

                    <div className="flex flex-1 flex-col overflow-hidden rounded-lg border border-[#DEDBD3] bg-white">
                        <div className="flex items-center justify-between border-b border-[#EAE7DF] bg-[#FAF9F6] px-3 py-2.5">
                            <div className="flex gap-1">
                                {[
                                    { key: 'waiting', label: `Tunggu (${stats.waiting ?? 0})` },
                                    { key: 'skipped', label: `Lewat (${stats.skipped ?? 0})` },
                                    {
                                        key: 'served',
                                        label: `Riwayat Konter (${counterServedHistory.length})`,
                                    },
                                ].map((tab) => (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => setActiveTab(tab.key)}
                                        className={`rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                                            activeTab === tab.key
                                                ? 'bg-[#141413] text-white'
                                                : 'text-[#615F59] hover:bg-[#EAE7DF] hover:text-[#141413]'
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="max-h-[460px] divide-y divide-[#EFECE6] overflow-y-auto">
                            {activeTab === 'waiting' &&
                                (waiting.length === 0 ? (
                                    <p className="px-4 py-12 text-center text-xs text-[#595751]">
                                        Tidak ada nomor antrian menunggu.
                                    </p>
                                ) : (
                                    waiting.map((ticket, index) => (
                                        <div
                                            key={ticket.id}
                                            className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#FAF9F6]"
                                        >
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <span className="tabular-code text-sm font-bold text-[#141413]">
                                                        {ticket.ticket_code}
                                                    </span>
                                                    {index === 0 && (
                                                        <span className="rounded bg-[#FEF3EE] px-1.5 py-0.5 text-[10px] font-semibold text-[#B83B0B]">
                                                            Terdepan
                                                        </span>
                                                    )}
                                                </div>
                                                {ticket.notes && (
                                                    <p className="truncate text-[11px] text-[#615F59]">
                                                        {ticket.notes}
                                                    </p>
                                                )}
                                            </div>
                                            <button
                                                type="button"
                                                disabled={busyKey !== null}
                                                onClick={() =>
                                                    runAction(
                                                        `manual-${ticket.id}`,
                                                        () =>
                                                            queueApi.callTicketByToken(
                                                                counterToken,
                                                                ticket.id,
                                                            ),
                                                        { announceTicket: true },
                                                    )
                                                }
                                                className="shrink-0 rounded border border-[#D4D1C8] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#141413] hover:border-[#B83808] hover:bg-[#B83808] hover:text-white disabled:opacity-40 cursor-pointer"
                                            >
                                                Panggil ke sini
                                            </button>
                                        </div>
                                    ))
                                ))}

                            {activeTab === 'skipped' &&
                                (skipped.length === 0 ? (
                                    <p className="px-4 py-12 text-center text-xs text-[#595751]">
                                        Belum ada antrian yang dilewati.
                                    </p>
                                ) : (
                                    skipped.map((ticket) => (
                                        <div
                                            key={ticket.id}
                                            className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#FAF9F6]"
                                        >
                                            <div className="min-w-0">
                                                <span className="tabular-code text-sm font-bold text-[#9A5B0A]">
                                                    {ticket.ticket_code}
                                                </span>
                                                {ticket.notes && (
                                                    <p className="truncate text-[11px] text-[#615F59]">
                                                        {ticket.notes}
                                                    </p>
                                                )}
                                            </div>
                                            <button
                                                type="button"
                                                disabled={busyKey !== null}
                                                onClick={() =>
                                                    runAction(
                                                        `recall-skip-${ticket.id}`,
                                                        () =>
                                                            queueApi.callTicketByToken(
                                                                counterToken,
                                                                ticket.id,
                                                            ),
                                                        { announceTicket: true },
                                                    )
                                                }
                                                className="shrink-0 rounded border border-[#E5D3B3] bg-[#FDF8EE] px-2.5 py-1.5 text-[11px] font-semibold text-[#9A5B0A] hover:bg-[#B45309] hover:text-white disabled:opacity-40 cursor-pointer"
                                            >
                                                Panggil ke sini
                                            </button>
                                        </div>
                                    ))
                                ))}

                            {activeTab === 'served' &&
                                (counterServedHistory.length === 0 ? (
                                    <p className="px-4 py-12 text-center text-xs text-[#595751]">
                                        Belum ada riwayat selesai di {counter.name}.
                                    </p>
                                ) : (
                                    counterServedHistory.map((ticket) => (
                                        <div
                                            key={ticket.id}
                                            className="flex items-center justify-between gap-3 px-4 py-3"
                                        >
                                            <div>
                                                <span className="tabular-code text-sm font-semibold text-[#141413]">
                                                    {ticket.ticket_code}
                                                </span>
                                                {ticket.notes && (
                                                    <p className="text-[11px] text-[#615F59]">
                                                        {ticket.notes}
                                                    </p>
                                                )}
                                            </div>
                                            <span className="tabular-code text-[11px] text-[#0F766E]">
                                                {ticket.served_at
                                                    ? new Date(ticket.served_at).toLocaleTimeString(
                                                          'id-ID',
                                                          { hour: '2-digit', minute: '2-digit' },
                                                      )
                                                    : 'Selesai'}
                                            </span>
                                        </div>
                                    ))
                                ))}
                        </div>
                    </div>
                </aside>
            </div>
        </main>
    );
}
