import React, { useEffect, useState } from 'react';
import {
    Check,
    Copy,
    Info,
    Maximize2,
    Minimize2,
    Printer,
    Ticket,
    X,
} from 'lucide-react';
import BrandMark from '../components/BrandMark';
import { queueApi } from '../lib/api';

const PAPER_STORAGE_KEY = 'antrian_thermal_paper';
const AUTOPRINT_STORAGE_KEY = 'antrian_thermal_autoprint';

function getInitialPaperWidth() {
    if (typeof window !== 'undefined') {
        const q = new URLSearchParams(window.location.search).get('paper');
        if (q === '80mm' || q === '58mm') return q;
    }
    try {
        return localStorage.getItem(PAPER_STORAGE_KEY) === '80mm' ? '80mm' : '58mm';
    } catch {
        return '58mm';
    }
}

function getInitialAutoPrint() {
    if (typeof window !== 'undefined') {
        const q = new URLSearchParams(window.location.search).get('autoprint');
        if (q === '1' || q === 'true') return true;
        if (q === '0' || q === 'false') return false;
    }
    try {
        return localStorage.getItem(AUTOPRINT_STORAGE_KEY) === '1';
    } catch {
        return false;
    }
}

export default function KioskPage({ state, onStateChange, onToast }) {
    const [notes, setNotes] = useState('');
    const [issuing, setIssuing] = useState(false);
    const [lastTicket, setLastTicket] = useState(null);
    const [pendingPrintId, setPendingPrintId] = useState(null);
    const [now, setNow] = useState(() => new Date());
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [paperWidth, setPaperWidth] = useState(() => getInitialPaperWidth());
    const [autoPrint, setAutoPrint] = useState(() => getInitialAutoPrint());
    const [guideOpen, setGuideOpen] = useState(false);
    const [copiedCmd, setCopiedCmd] = useState(null);

    const settings = state?.settings;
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

    useEffect(() => {
        if (!guideOpen) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') setGuideOpen(false);
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [guideOpen]);

    // Persist auto-print setting
    useEffect(() => {
        try {
            localStorage.setItem(AUTOPRINT_STORAGE_KEY, autoPrint ? '1' : '0');
        } catch {
            // ignore storage errors
        }
    }, [autoPrint]);

    // Keep @page thermal roll width synchronized with chosen paper size (58mm / 80mm)
    useEffect(() => {
        try {
            localStorage.setItem(PAPER_STORAGE_KEY, paperWidth);
        } catch {
            // ignore storage errors
        }
        document.documentElement.setAttribute('data-thermal-paper', paperWidth);
        document.body.setAttribute('data-thermal-paper', paperWidth);

        let styleEl = document.getElementById('thermal-page-size');
        if (!styleEl) {
            styleEl = document.createElement('style');
            styleEl.id = 'thermal-page-size';
            document.head.appendChild(styleEl);
        }
        styleEl.textContent = `@page { size: ${paperWidth} auto; margin: 0; }`;

        return () => {
            document.documentElement.removeAttribute('data-thermal-paper');
            document.body.removeAttribute('data-thermal-paper');
        };
    }, [paperWidth]);

    // Trigger window.print() ONLY AFTER React commits the newly issued ticket to #thermal-receipt
    useEffect(() => {
        if (!pendingPrintId || !lastTicket || lastTicket.id !== pendingPrintId) return;
        const raf = requestAnimationFrame(() => {
            setTimeout(() => {
                window.print();
                setPendingPrintId(null);
            }, 120);
        });
        return () => cancelAnimationFrame(raf);
    }, [pendingPrintId, lastTicket]);

    const handleToggleFullscreen = () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
            document.exitFullscreen?.().catch(() => {});
        }
    };

    const handleTakeTicket = async (e) => {
        e.preventDefault();
        setIssuing(true);
        try {
            const res = await queueApi.issuePublicTicket({
                notes: notes.trim() || undefined,
            });
            if (res.state) onStateChange(res.state);
            setLastTicket(res.ticket);
            setNotes('');
            onToast?.(
                autoPrint
                    ? `Nomor ${res.ticket.ticket_code} dibuat & mencetak (${paperWidth})...`
                    : `Nomor antrian ${res.ticket.ticket_code} berhasil diambil.`,
                'success',
            );
            if (autoPrint && res.ticket?.id) {
                setPendingPrintId(res.ticket.id);
            }
        } catch (err) {
            onToast?.(err.message || 'Gagal mengambil nomor antrian.', 'error');
        } finally {
            setIssuing(false);
        }
    };

    const handlePrint = () => {
        if (!lastTicket) return;
        window.print();
    };

    const handleCopyCommand = async (key, text) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedCmd(key);
            onToast?.('Command shortcut berhasil disalin.', 'success');
            setTimeout(() => setCopiedCmd(null), 2000);
        } catch {
            onToast?.('Silakan salin perintah secara manual.', 'error');
        }
    };

    const origin =
        typeof window !== 'undefined' ? window.location.origin : 'https://antrean.muhilman.com';
    const kioskAutoUrl = `${origin}/ambil-nomor?paper=${paperWidth}&autoprint=1`;

    const shortcutCommands = [
        {
            key: 'chrome-kiosk',
            title: 'Google Chrome — Fullscreen Kiosk + Auto Cetak (Disarankan)',
            cmd: `"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --kiosk-printing --kiosk "${kioskAutoUrl}"`,
        },
        {
            key: 'chrome-window',
            title: 'Google Chrome — Jendela Biasa + Auto Cetak (Tanpa Dialog Print)',
            cmd: `"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --kiosk-printing "${kioskAutoUrl}"`,
        },
        {
            key: 'edge-kiosk',
            title: 'Microsoft Edge — Fullscreen Kiosk + Auto Cetak',
            cmd: `"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe" --kiosk-printing --kiosk "${kioskAutoUrl}"`,
        },
    ];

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

    const formattedTicketDate = lastTicket
        ? new Date(lastTicket.created_at).toLocaleString('id-ID', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
          })
        : '';

    return (
        <>
            {/* On-Screen Standalone Public Kiosk UI (completely hidden during thermal print) */}
            <div className="no-print flex min-h-screen flex-col bg-[#F5F4F0] text-[#141413]">
                <header className="border-b border-[#DEDBD3] bg-white px-6 py-4 sm:px-8">
                    <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4">
                        <div className="flex min-w-0 items-center gap-3.5">
                            <BrandMark
                                logoUrl={settings?.logo_url}
                                title={settings?.app_title}
                                size="lg"
                            />
                            <div className="min-w-0">
                                <h1 className="truncate text-xl font-bold tracking-tight text-[#141413] sm:text-2xl">
                                    {settings?.app_title || 'Pelayanan Terpadu'}
                                </h1>
                                <p className="truncate text-xs text-[#615F59] sm:text-sm">
                                    {settings?.app_subtitle ||
                                        'Sistem Pemanggilan Antrian Bergilir'}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-4">
                            <div className="text-right">
                                <p className="tabular-code text-xl font-bold leading-none text-[#141413] sm:text-2xl">
                                    {timeStr}
                                </p>
                                <p className="mt-1 text-xs text-[#615F59]">{dateStr}</p>
                            </div>

                            <button
                                type="button"
                                onClick={handleToggleFullscreen}
                                title={isFullscreen ? 'Keluar layar penuh' : 'Mode layar penuh'}
                                aria-label={
                                    isFullscreen ? 'Keluar layar penuh' : 'Mode layar penuh'
                                }
                                className="rounded-md border border-[#D4D1C8] bg-[#FAF9F6] p-2 text-[#141413] transition-colors hover:border-[#141413] cursor-pointer"
                            >
                                {isFullscreen ? (
                                    <Minimize2 className="h-4 w-4" />
                                ) : (
                                    <Maximize2 className="h-4 w-4" />
                                )}
                            </button>
                        </div>
                    </div>
                </header>

                <main className="mx-auto flex w-full max-w-5xl flex-1 items-center px-4 py-8 sm:px-6">
                    <div className="grid w-full grid-cols-1 gap-6 md:grid-cols-12">
                        {/* Dispenser Panel */}
                        <section className="flex flex-col justify-between rounded-xl border border-[#DEDBD3] bg-white p-6 sm:p-8 md:col-span-7">
                            <div>
                                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#B83808]">
                                    Layanan Mandiri • Ambil Nomor Antrian
                                </p>
                                <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#141413]">
                                    Silakan Ambil Nomor Antrian Anda
                                </h2>
                                <p className="mt-1 text-xs leading-relaxed text-[#615F59]">
                                    Tekan tombol di bawah untuk mendapatkan nomor antrian baru, lalu
                                    tunggu panggilan pada layar display.
                                </p>

                                <div className="mt-6 grid grid-cols-2 divide-x divide-[#ECEAE2] rounded-lg border border-[#ECEAE2] bg-[#FAF9F6]">
                                    <div className="p-4">
                                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#615F59]">
                                            Nomor Berikutnya
                                        </p>
                                        <p className="tabular-code mt-1 text-3xl font-bold text-[#141413] sm:text-4xl">
                                            {stats.next_preview_code ||
                                                settings?.default_preview_code ||
                                                'A-001'}
                                        </p>
                                    </div>
                                    <div className="p-4">
                                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#615F59]">
                                            Sedang Menunggu
                                        </p>
                                        <p className="tabular-code mt-1 text-3xl font-bold text-[#B45309] sm:text-4xl">
                                            {stats.waiting ?? 0}
                                        </p>
                                    </div>
                                </div>

                                <form onSubmit={handleTakeTicket} className="mt-6 space-y-4">
                                    <div>
                                        <label
                                            htmlFor="kiosk-notes"
                                            className="block text-xs font-medium text-[#4C4A45]"
                                        >
                                            Nama / Keperluan (opsional)
                                        </label>
                                        <input
                                            id="kiosk-notes"
                                            type="text"
                                            value={notes}
                                            onChange={(e) => setNotes(e.target.value)}
                                            maxLength={120}
                                            placeholder="Boleh dikosongkan — langsung tekan tombol ambil nomor"
                                            className="mt-1.5 w-full rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141413] placeholder:text-[#595751] focus:border-[#141413] focus:bg-white focus:outline-none"
                                        />
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={issuing}
                                        className="inline-flex w-full items-center justify-center gap-2.5 rounded-lg bg-[#B83808] px-5 py-4 text-base font-semibold text-white transition-colors hover:bg-[#962C05] disabled:opacity-50 cursor-pointer"
                                    >
                                        {autoPrint ? (
                                            <Printer className="h-5 w-5" />
                                        ) : (
                                            <Ticket className="h-5 w-5" />
                                        )}
                                        <span>
                                            {issuing
                                                ? 'Membuat Nomor...'
                                                : autoPrint
                                                  ? `Ambil & Langsung Cetak (${paperWidth})`
                                                  : 'Ambil Nomor Antrian'}
                                        </span>
                                    </button>
                                </form>
                            </div>

                            <p className="mt-6 text-xs text-[#615F59]">
                                Tersedia{' '}
                                <span className="tabular-code font-semibold text-[#141413]">
                                    {settings?.active_counters || 4}
                                </span>{' '}
                                {settings?.counter_label || 'Konter'} aktif untuk pelayanan
                                bergilir.
                            </p>
                        </section>

                        {/* Compact Thermal Receipt Preview & Print Controls */}
                        <section className="flex flex-col justify-between md:col-span-5">
                            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-[#DEDBD3] bg-[#ECEAE2]/70 p-5">
                                <div className="w-full max-w-[260px] rounded-md border border-dashed border-[#BDB9AE] bg-white px-5 py-4 text-center shadow-xs">
                                    <p className="truncate text-[11px] font-bold uppercase tracking-wider text-[#141413]">
                                        {settings?.app_title || 'Pelayanan Terpadu'}
                                    </p>

                                    <hr className="my-2.5 border-t border-dashed border-[#D4D1C8]" />

                                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#615F59]">
                                        Nomor Antrian
                                    </p>
                                    <p
                                        className={`tabular-code my-1.5 text-5xl font-bold leading-none tracking-tight ${
                                            lastTicket ? 'text-[#141413]' : 'text-[#6B6860]'
                                        }`}
                                    >
                                        {lastTicket ? lastTicket.ticket_code : '---'}
                                    </p>
                                    {lastTicket?.notes && (
                                        <p className="truncate text-[11px] font-medium text-[#4C4A45]">
                                            {lastTicket.notes}
                                        </p>
                                    )}

                                    <hr className="my-2.5 border-t border-dashed border-[#D4D1C8]" />

                                    {lastTicket ? (
                                        <>
                                            <p className="tabular-code text-[10px] text-[#615F59]">
                                                {formattedTicketDate}
                                            </p>
                                            <p className="mt-0.5 text-[10px] text-[#615F59]">
                                                Harap tunggu panggilan di layar
                                            </p>
                                        </>
                                    ) : (
                                        <p className="text-[10px] text-[#595751]">
                                            Format kertas thermal ringkas ({paperWidth})
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="mt-3 space-y-2">
                                {/* Paper Size + Auto-Print + POS80 Guide */}
                                <div className="space-y-2.5 rounded-lg border border-[#DEDBD3] bg-white p-3 text-[11px]">
                                    <div className="flex items-center justify-between">
                                        <span className="font-medium text-[#4C4A45]">
                                            Ukuran Kertas Thermal
                                        </span>
                                        <div className="flex items-center gap-1">
                                            {['58mm', '80mm'].map((size) => (
                                                <button
                                                    key={size}
                                                    type="button"
                                                    onClick={() => setPaperWidth(size)}
                                                    className={`tabular-code rounded px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                                                        paperWidth === size
                                                            ? 'bg-[#141413] text-white'
                                                            : 'bg-[#F5F4F0] text-[#4C4A45] hover:bg-[#EAE7DF]'
                                                    }`}
                                                >
                                                    {size}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between gap-2 border-t border-[#EFECE6] pt-2.5">
                                        <label className="flex items-center gap-2 font-medium text-[#141413] select-none cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={autoPrint}
                                                onChange={(e) => setAutoPrint(e.target.checked)}
                                                className="h-3.5 w-3.5 accent-[#B83808]"
                                            />
                                            <span>Langsung cetak saat ambil nomor</span>
                                        </label>

                                        <button
                                            type="button"
                                            onClick={() => setGuideOpen(true)}
                                            className="inline-flex shrink-0 items-center gap-1 rounded border border-[#D4D1C8] bg-[#FAF9F6] px-2 py-1 text-[10px] font-semibold text-[#B83808] hover:border-[#B83808] cursor-pointer"
                                        >
                                            <Info className="h-3 w-3" />
                                            <span>Info Auto Cetak</span>
                                        </button>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    disabled={!lastTicket}
                                    onClick={handlePrint}
                                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#141413] bg-[#141413] px-4 py-3 text-xs font-semibold text-white transition-colors hover:bg-[#2B2B29] disabled:opacity-40 cursor-pointer"
                                >
                                    <Printer className="h-4 w-4" />
                                    <span>Cetak Ulang Struk ({paperWidth})</span>
                                </button>
                            </div>
                        </section>
                    </div>
                </main>

                <footer className="border-t border-[#DEDBD3] bg-white px-6 py-3 text-center text-xs text-[#615F59]">
                    {settings?.ticker_text?.trim() ||
                        `Terima kasih telah menunggu dengan tertib. Perhatikan layar display untuk ${(settings?.counter_label || 'Konter').toLowerCase()} tujuan Anda.`}
                </footer>
            </div>

            {/* POS80 / Thermal Silent Auto-Print Setup Guide Modal */}
            {guideOpen && (
                <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#DEDBD3] bg-white text-[#141413]">
                        <div className="sticky top-0 flex items-center justify-between border-b border-[#ECEAE2] bg-[#FAF9F6] px-5 py-4">
                            <div className="flex items-center gap-2">
                                <Printer className="h-4 w-4 text-[#B83808]" />
                                <h2 className="text-sm font-bold text-[#141413]">
                                    Panduan Auto-Cetak Tanpa Klik Print (Printer Thermal POS80)
                                </h2>
                            </div>
                            <button
                                type="button"
                                onClick={() => setGuideOpen(false)}
                                aria-label="Tutup panduan"
                                className="rounded p-1 text-[#595751] hover:bg-[#EAE7DF] hover:text-[#141413] cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="space-y-5 p-5 text-xs leading-relaxed text-[#4C4A45]">
                            <p>
                                Agar saat pengunjung menekan <strong>Ambil & Langsung Cetak</strong>{' '}
                                kertas langsung keluar dari printer <strong>POS80</strong> tanpa
                                muncul kotak dialog Print browser, aktifkan mode{' '}
                                <code className="tabular-code rounded bg-[#F5F4F0] px-1.5 py-0.5 font-semibold text-[#141413]">
                                    --kiosk-printing
                                </code>{' '}
                                di shortcut Chrome/Edge Windows:
                            </p>

                            <ol className="list-decimal space-y-2 pl-5">
                                <li>
                                    <strong>Set Printer POS80 sebagai Default Printer</strong> di
                                    Windows (<em>Settings → Printers & scanners → POS80 → Set as
                                    default</em>, lalu matikan opsi{' '}
                                    <em>"Let Windows manage my default printer"</em>).
                                </li>
                                <li>
                                    Di <strong>Printing Preferences</strong> printer POS80, pilih
                                    ukuran kertas <strong>{paperWidth}</strong>, margin{' '}
                                    <strong>None / 0</strong>, dan pastikan{' '}
                                    <strong>Auto-Cut</strong> aktif.
                                </li>
                                <li>
                                    Buat shortcut baru Chrome atau Edge di Desktop → klik kanan{' '}
                                    <strong>Properties</strong> → ganti kolom{' '}
                                    <strong>Target</strong> dengan salah satu perintah di bawah ini:
                                </li>
                            </ol>

                            <div className="space-y-3">
                                {shortcutCommands.map((item) => (
                                    <div
                                        key={item.key}
                                        className="rounded-lg border border-[#DEDBD3] bg-[#FAF9F6] p-3"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="text-[11px] font-bold text-[#141413]">
                                                {item.title}
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleCopyCommand(item.key, item.cmd)
                                                }
                                                className="inline-flex shrink-0 items-center gap-1 rounded border border-[#D4D1C8] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#141413] hover:border-[#141413] cursor-pointer"
                                            >
                                                {copiedCmd === item.key ? (
                                                    <Check className="h-3 w-3 text-[#0F766E]" />
                                                ) : (
                                                    <Copy className="h-3 w-3 text-[#595751]" />
                                                )}
                                                <span>
                                                    {copiedCmd === item.key ? 'Tersalin' : 'Salin'}
                                                </span>
                                            </button>
                                        </div>
                                        <pre className="tabular-code mt-2 overflow-x-auto rounded border border-[#E6E4DC] bg-white p-2.5 text-[11px] text-[#141413]">
                                            {item.cmd}
                                        </pre>
                                    </div>
                                ))}
                            </div>

                            <div className="rounded-md border border-[#E5D3B3] bg-[#FDF8EE] px-3.5 py-2.5 text-[11px] text-[#7A4406]">
                                <strong>Penting:</strong> Tutup terlebih dahulu semua jendela
                                Chrome/Edge yang sedang berjalan (termasuk ikon di pojok kanan
                                bawah taskbar) sebelum membuka lewat shortcut baru agar flag{' '}
                                <code className="tabular-code font-semibold">--kiosk-printing</code>{' '}
                                aktif. Tekan <code className="tabular-code font-semibold">Alt+F4</code>{' '}
                                untuk keluar dari mode fullscreen <code>--kiosk</code>.
                            </div>

                            <div className="flex justify-end">
                                <button
                                    type="button"
                                    onClick={() => setGuideOpen(false)}
                                    className="rounded-md bg-[#141413] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2B2B29] cursor-pointer"
                                >
                                    Tutup Panduan
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Dedicated Short Thermal Kiosk Print Receipt (Only rendered on @media print) */}
            <div id="thermal-receipt" data-paper={paperWidth} aria-hidden="true">
                {settings?.logo_url && (
                    <img
                        src={settings.logo_url}
                        alt={settings?.app_title || 'Logo'}
                        className="tr-logo"
                    />
                )}
                <p className="tr-title">{settings?.app_title || 'Pelayanan Terpadu'}</p>
                {settings?.app_subtitle && (
                    <p className="tr-subtitle">{settings.app_subtitle}</p>
                )}

                <hr className="tr-divider" />

                <p className="tr-label">Nomor Antrian</p>
                <p className="tr-code">{lastTicket?.ticket_code || '---'}</p>
                {lastTicket?.notes && <p className="tr-note">{lastTicket.notes}</p>}

                <hr className="tr-divider" />

                <p className="tr-meta">{formattedTicketDate}</p>
                <p className="tr-foot">Harap tunggu panggilan di layar</p>
            </div>
        </>
    );
}
