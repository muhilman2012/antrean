import React, { useState } from 'react';
import {
    ArrowRight,
    Check,
    Copy,
    ExternalLink,
    KeyRound,
    Minus,
    Plus,
    RefreshCw,
    Trash2,
} from 'lucide-react';
import { adminApi, queueApi } from '../lib/api';

export default function OperatorPage({ state, onStateChange, onNavigate, onToast }) {
    const [busyKey, setBusyKey] = useState(null);
    const [copiedNumber, setCopiedNumber] = useState(null);
    const [confirmResetOpen, setConfirmResetOpen] = useState(false);

    const settings = state?.settings;
    const counterLabel = settings?.counter_label || 'Konter';
    const counterLabelLower = counterLabel.toLowerCase();
    const counterSlug = settings?.counter_slug || 'konter';
    const counters = state?.counters || [];
    const stats = state?.stats || {};
    const activeCounterCount = settings?.active_counters || 4;

    const runAction = async (key, fn) => {
        setBusyKey(key);
        try {
            const res = await fn();
            if (res?.state) {
                onStateChange(res.state);
            } else {
                const fresh = await queueApi.getState();
                onStateChange(fresh);
            }
            if (res?.message) {
                onToast(res.message, 'success');
            }
        } catch (err) {
            onToast(err.message || 'Gagal memproses permintaan.', 'error');
        } finally {
            setBusyKey(null);
        }
    };

    const handleAdjustCounters = (nextCount) => {
        const clamped = Math.max(1, Math.min(10, nextCount));
        if (clamped === activeCounterCount) return;
        runAction(`counters-${clamped}`, () =>
            queueApi.updateSettings({ active_counters: clamped }),
        );
    };

    const handleCopyLink = async (counter) => {
        if (!counter.access_token) return;
        const fullUrl = `${window.location.origin}/${counterSlug}/${counter.access_token}`;
        try {
            await navigator.clipboard.writeText(fullUrl);
            setCopiedNumber(counter.number);
            onToast(`Tautan rahasia ${counter.name} berhasil disalin.`, 'success');
            setTimeout(() => setCopiedNumber(null), 2000);
        } catch {
            onToast(fullUrl, 'success');
        }
    };

    const handleRegenerateToken = (counter) => {
        if (
            !window.confirm(
                `Acak ulang token tautan untuk ${counter.name}? Tautan lama tidak akan bisa dibuka lagi.`,
            )
        ) {
            return;
        }
        runAction(`regen-${counter.number}`, () =>
            adminApi.regenerateCounterToken(counter.number),
        );
    };

    const gridColsClass =
        counters.length === 1
            ? 'grid-cols-1 max-w-md'
            : counters.length === 2
              ? 'grid-cols-1 sm:grid-cols-2 max-w-3xl'
              : counters.length <= 4
                ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
                : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5';

    return (
        <main className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6">
            {/* Top Toolbar: Admin Hub + 1-10 Counter Adjuster + Tallies */}
            <section className="rounded-xl border border-[#DEDBD3] bg-white">
                <div className="grid grid-cols-1 divide-y divide-[#EAE7DF] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
                    <div className="p-5 lg:col-span-5">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B83808]">
                            Panel Admin • Tautan Token Terproteksi
                        </p>
                        <h2 className="mt-1 text-xl font-bold tracking-tight text-[#141413]">
                            Pilih & Bagikan {counterLabel}
                        </h2>
                        <p className="mt-1 text-xs leading-relaxed text-[#615F59]">
                            Setiap {counterLabelLower} memiliki tautan UUID unik (
                            <span className="tabular-code font-medium text-[#141413]">
                                /{counterSlug}/…
                            </span>
                            ) dan akun petugas terpisah. Salin tautan untuk perangkat petugas atau
                            acak ulang token kapan saja.
                        </p>
                    </div>

                    {/* Adjust 1-10 Counters */}
                    <div className="flex flex-col justify-between gap-3 p-5 lg:col-span-4">
                        <div className="flex items-center justify-between gap-2">
                            <div>
                                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#615F59]">
                                    Jumlah {counterLabel} Aktif (1–10)
                                </p>
                                <p className="mt-0.5 text-xs text-[#615F59]">
                                    Ubah jumlah {counterLabelLower} sewaktu-waktu
                                </p>
                            </div>
                            <div className="flex items-center gap-1">
                                <button
                                    type="button"
                                    disabled={activeCounterCount <= 1 || busyKey !== null}
                                    onClick={() => handleAdjustCounters(activeCounterCount - 1)}
                                    aria-label={`Kurangi ${counterLabelLower}`}
                                    className="flex h-8 w-8 items-center justify-center rounded border border-[#D4D1C8] bg-[#FAF9F6] text-[#141413] hover:border-[#141413] disabled:opacity-40 cursor-pointer"
                                >
                                    <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="tabular-code w-9 text-center text-base font-bold text-[#141413]">
                                    {activeCounterCount}
                                </span>
                                <button
                                    type="button"
                                    disabled={activeCounterCount >= 10 || busyKey !== null}
                                    onClick={() => handleAdjustCounters(activeCounterCount + 1)}
                                    aria-label={`Tambah ${counterLabelLower}`}
                                    className="flex h-8 w-8 items-center justify-center rounded border border-[#D4D1C8] bg-[#FAF9F6] text-[#141413] hover:border-[#141413] disabled:opacity-40 cursor-pointer"
                                >
                                    <Plus className="h-3.5 w-3.5" />
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
                            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                                <button
                                    key={num}
                                    type="button"
                                    disabled={busyKey !== null}
                                    onClick={() => handleAdjustCounters(num)}
                                    className={`tabular-code h-9 rounded border text-xs font-semibold transition-colors cursor-pointer ${
                                        num === activeCounterCount
                                            ? 'border-[#141413] bg-[#141413] text-white'
                                            : num < activeCounterCount
                                              ? 'border-[#D4D1C8] bg-[#F5F4F0] text-[#141413] hover:border-[#141413]'
                                              : 'border-[#E6E4DC] bg-white text-[#595751] hover:border-[#141413] hover:text-[#141413]'
                                    }`}
                                >
                                    {num}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Queue Summary & Session Reset */}
                    <div className="flex flex-col justify-between gap-3 p-5 lg:col-span-3">
                        <div className="grid grid-cols-3 divide-x divide-[#EAE7DF] rounded-md border border-[#EAE7DF] bg-[#FAF9F6]">
                            <div className="px-2.5 py-2">
                                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#615F59]">
                                    Tunggu
                                </p>
                                <p className="tabular-code mt-0.5 text-lg font-bold text-[#B45309]">
                                    {stats.waiting ?? 0}
                                </p>
                            </div>
                            <div className="px-2.5 py-2">
                                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#615F59]">
                                    Aktif
                                </p>
                                <p className="tabular-code mt-0.5 text-lg font-bold text-[#B83808]">
                                    {stats.calling ?? 0}
                                </p>
                            </div>
                            <div className="px-2.5 py-2">
                                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#615F59]">
                                    Selesai
                                </p>
                                <p className="tabular-code mt-0.5 text-lg font-bold text-[#0F766E]">
                                    {stats.served ?? 0}
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            disabled={busyKey !== null}
                            onClick={() => setConfirmResetOpen(true)}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#E5C5C1] bg-[#FDF4F3] px-3 py-2 text-xs font-medium text-[#9A2E1B] transition-colors hover:border-[#9A2E1B] cursor-pointer"
                        >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Reset Sesi Antrian</span>
                        </button>
                    </div>
                </div>
            </section>

            {/* Counter Cards Launcher */}
            <section className="mt-7">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#615F59]">
                        Daftar {counters.length} {counterLabel} Aktif
                    </h3>
                    <span className="tabular-code text-xs text-[#615F59]">
                        Format Nomor: {settings?.default_preview_code || 'A-001'}
                    </span>
                </div>

                <div className={`grid gap-4 ${gridColsClass}`}>
                    {counters.map((counter) => {
                        const current = counter.current_ticket;
                        const token = counter.access_token || '';
                        const path = `/${counterSlug}/${token}`;
                        const shortToken = token
                            ? `${token.slice(0, 8)}…${token.slice(-4)}`
                            : '—';
                        const isCopied = copiedNumber === counter.number;

                        return (
                            <article
                                key={counter.number}
                                className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#DEDBD3] bg-white transition-colors hover:border-[#141413]"
                            >
                                <div className="p-5">
                                    <div className="flex items-start justify-between gap-2">
                                        <span
                                            className={`tabular-code flex h-10 w-10 items-center justify-center rounded-md text-sm font-bold ${
                                                current
                                                    ? 'bg-[#B83808] text-white'
                                                    : 'bg-[#141413] text-white'
                                            }`}
                                        >
                                            {String(counter.number).padStart(2, '0')}
                                        </span>

                                        <span
                                            className={`rounded border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                                                current
                                                    ? 'border-[#F2C3AE] bg-[#FEF3EE] text-[#B83B0B]'
                                                    : 'border-[#C8DFD8] bg-[#EDF7F4] text-[#0F5C52]'
                                            }`}
                                        >
                                            {current ? 'Melayani' : 'Siap'}
                                        </span>
                                    </div>

                                    <h4 className="mt-4 truncate text-base font-bold text-[#141413]">
                                        {counter.name}
                                    </h4>

                                    <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#615F59]">
                                        <KeyRound className="h-3 w-3 shrink-0 text-[#595751]" />
                                        <span className="tabular-code truncate">
                                            {shortToken}
                                        </span>
                                    </div>

                                    {counter.operator_username && (
                                        <p className="tabular-code mt-0.5 text-[11px] text-[#615F59]">
                                            Akun: @{counter.operator_username}
                                        </p>
                                    )}

                                    <div className="mt-4 flex items-baseline justify-between border-t border-[#EFECE6] pt-3">
                                        <span className="text-[11px] text-[#615F59]">
                                            Dipanggil
                                        </span>
                                        <span
                                            className={`tabular-code text-lg font-bold ${
                                                current ? 'text-[#141413]' : 'text-[#C8C5BA]'
                                            }`}
                                        >
                                            {current ? current.ticket_code : '---'}
                                        </span>
                                    </div>
                                </div>

                                <div className="space-y-2 border-t border-[#ECEAE2] bg-[#FAF9F6] p-3">
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            disabled={!token}
                                            onClick={() => onNavigate(path)}
                                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#141413] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#B83808] disabled:opacity-40 cursor-pointer"
                                        >
                                            <span>Buka {counterLabel}</span>
                                            <ArrowRight className="h-3.5 w-3.5" />
                                        </button>
                                        <a
                                            href={path}
                                            target="_blank"
                                            rel="noreferrer"
                                            title={`Buka ${counter.name} di tab baru`}
                                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#D4D1C8] bg-white text-[#4C4A45] transition-colors hover:border-[#141413] hover:text-[#141413]"
                                        >
                                            <ExternalLink className="h-3.5 w-3.5" />
                                        </a>
                                    </div>

                                    <div className="grid grid-cols-2 gap-1.5">
                                        <button
                                            type="button"
                                            disabled={!token}
                                            onClick={() => handleCopyLink(counter)}
                                            className="inline-flex items-center justify-center gap-1 rounded border border-[#D4D1C8] bg-white px-2 py-1.5 text-[11px] font-medium text-[#141413] hover:border-[#141413] cursor-pointer"
                                        >
                                            {isCopied ? (
                                                <Check className="h-3 w-3 text-[#0F766E]" />
                                            ) : (
                                                <Copy className="h-3 w-3 text-[#615F59]" />
                                            )}
                                            <span>{isCopied ? 'Tersalin' : 'Salin Link'}</span>
                                        </button>
                                        <button
                                            type="button"
                                            disabled={busyKey !== null}
                                            onClick={() => handleRegenerateToken(counter)}
                                            title={`Acak ulang UUID tautan ${counterLabelLower} ini`}
                                            className="inline-flex items-center justify-center gap-1 rounded border border-[#D4D1C8] bg-white px-2 py-1.5 text-[11px] font-medium text-[#4C4A45] hover:border-[#9A2E1B] hover:text-[#9A2E1B] disabled:opacity-40 cursor-pointer"
                                        >
                                            <RefreshCw className="h-3 w-3" />
                                            <span>Acak Link</span>
                                        </button>
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            </section>

            {/* Confirmation Modal for Queue Reset */}
            {confirmResetOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
                    <div className="w-full max-w-md rounded-lg border border-[#DEDBD3] bg-white p-6">
                        <h3 className="text-base font-semibold text-[#141413]">
                            Reset Nomor Antrian Sesi Ini?
                        </h3>
                        <p className="mt-2 text-xs leading-relaxed text-[#615F59]">
                            Seluruh daftar tunggu, pemanggilan aktif, dan riwayat selesai akan
                            dikosongkan sehingga penomoran dimulai kembali dari{' '}
                            <span className="tabular-code font-semibold text-[#141413]">
                                {settings?.default_preview_code || 'A-001'}
                            </span>
                            . Pengaturan judul, logo, token {counterLabelLower}, dan akun tidak berubah.
                        </p>
                        <div className="mt-5 flex flex-wrap justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setConfirmResetOpen(false)}
                                className="rounded-md border border-[#D4D1C8] bg-white px-3.5 py-2 text-xs font-medium text-[#141413] hover:border-[#141413] cursor-pointer"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setConfirmResetOpen(false);
                                    runAction('reset-empty', () =>
                                        queueApi.resetQueue({ seedDefault: false }),
                                    );
                                }}
                                className="rounded-md bg-[#9A2E1B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#7F2313] cursor-pointer"
                            >
                                Kosongkan Semua
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setConfirmResetOpen(false);
                                    runAction('reset-seed', () =>
                                        queueApi.resetQueue({ seedDefault: true }),
                                    );
                                }}
                                className="rounded-md bg-[#141413] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2E2E2B] cursor-pointer"
                            >
                                Reset + Siapkan 3 Nomor
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </main>
    );
}
