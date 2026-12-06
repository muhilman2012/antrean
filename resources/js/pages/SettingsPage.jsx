import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    Check,
    Copy,
    KeyRound,
    RefreshCw,
    RotateCcw,
    Save,
    ShieldCheck,
    Trash2,
    Upload,
    Volume2,
} from 'lucide-react';
import BrandMark from '../components/BrandMark';
import { adminApi, queueApi } from '../lib/api';
import {
    BELL_OPTIONS,
    VOICE_STYLE_PRESETS,
    announceQueueCall,
    listAvailableVoices,
    playBell,
} from '../lib/announcer';

const COUNTER_LABEL_PRESETS = ['Konter', 'Loket', 'Meja', 'Poli', 'Ruang', 'Kasir'];

export default function SettingsPage({ state, onStateChange, onToast, onAuthRefresh }) {
    const settings = state?.settings;
    const fileInputRef = useRef(null);

    const [form, setForm] = useState({
        app_title: 'Pelayanan Terpadu',
        app_subtitle: 'Sistem Pemanggilan Antrian Bergilir',
        queue_prefix: 'A',
        queue_digits: 3,
        queue_start_number: 1,
        active_counters: 4,
        counter_label: 'Konter',
        counter_names: {},
        ticker_text: '',
        voice_enabled: true,
        bell_sound: 'classic_chime',
        voice_style: 'natural',
        voice_name: '',
        voice_rate: 0.95,
        voice_pitch: 1.0,
    });

    const [availableVoices, setAvailableVoices] = useState([]);

    useEffect(() => {
        const refreshVoices = () => setAvailableVoices(listAvailableVoices());
        refreshVoices();
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
            return () =>
                window.speechSynthesis.removeEventListener?.('voiceschanged', refreshVoices);
        }
    }, []);

    const [saving, setSaving] = useState(false);
    const [uploadingLogo, setUploadingLogo] = useState(false);

    // Security: Accounts & UUID counter tokens
    const [accessData, setAccessData] = useState(null);
    const [userDrafts, setUserDrafts] = useState({});
    const [savingUserId, setSavingUserId] = useState(null);
    const [regenKey, setRegenKey] = useState(null);
    const [copiedCounter, setCopiedCounter] = useState(null);

    const loadAccess = useCallback(async () => {
        try {
            const data = await adminApi.getAccess();
            setAccessData(data);
            const drafts = {};
            if (data.admin) {
                drafts[data.admin.id] = {
                    username: data.admin.username || '',
                    name: data.admin.name || '',
                    password: '',
                };
            }
            (data.counters || []).forEach((c) => {
                if (c.operator) {
                    drafts[c.operator.id] = {
                        username: c.operator.username || '',
                        name: c.operator.name || '',
                        password: '',
                    };
                }
            });
            setUserDrafts(drafts);
        } catch {
            // handled quietly
        }
    }, []);

    useEffect(() => {
        loadAccess();
    }, [loadAccess, settings?.active_counters]);

    useEffect(() => {
        if (!settings) return;
        setForm({
            app_title: settings.app_title || '',
            app_subtitle: settings.app_subtitle || '',
            queue_prefix: settings.queue_prefix ?? 'A',
            queue_digits: settings.queue_digits ?? 3,
            queue_start_number: settings.queue_start_number ?? 1,
            active_counters: settings.active_counters ?? 4,
            counter_label: settings.counter_label || 'Konter',
            counter_names: { ...(settings.counter_names || {}) },
            ticker_text: settings.ticker_text || '',
            voice_enabled: settings.voice_enabled ?? true,
            bell_sound: settings.bell_sound || 'classic_chime',
            voice_style: settings.voice_style || 'natural',
            voice_name: settings.voice_name || '',
            voice_rate: settings.voice_rate ?? 0.95,
            voice_pitch: settings.voice_pitch ?? 1.0,
        });
    }, [settings]);

    const formatPreview = (offset = 0) => {
        const prefix = (form.queue_prefix || '').toUpperCase().trim();
        const digits = Math.max(1, Math.min(5, Number(form.queue_digits) || 3));
        const num = Math.max(1, Number(form.queue_start_number) || 1) + offset;
        const padded = String(num).padStart(digits, '0');
        return prefix ? `${prefix}-${padded}` : padded;
    };

    const handleCounterLabelPreset = (label) => {
        const updatedNames = { ...form.counter_names };
        for (let i = 1; i <= 10; i++) {
            updatedNames[String(i)] = `${label} ${i}`;
        }
        setForm((prev) => ({
            ...prev,
            counter_label: label,
            counter_names: updatedNames,
        }));
    };

    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const res = await queueApi.updateSettings({
                ...form,
                queue_digits: Number(form.queue_digits),
                queue_start_number: Number(form.queue_start_number),
                active_counters: Number(form.active_counters),
                voice_rate: Number(form.voice_rate),
                voice_pitch: Number(form.voice_pitch),
            });
            const fresh = await queueApi.getState();
            onStateChange(fresh);
            await loadAccess();
            onToast(res.message || 'Pengaturan disimpan.', 'success');
        } catch (err) {
            onToast(err.message || 'Gagal menyimpan pengaturan.', 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleLogoUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploadingLogo(true);
        try {
            const res = await queueApi.uploadLogo(file);
            const fresh = await queueApi.getState();
            onStateChange(fresh);
            onToast(res.message || 'Logo diperbarui.', 'success');
        } catch (err) {
            onToast(err.message || 'Gagal mengunggah logo.', 'error');
        } finally {
            setUploadingLogo(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleDeleteLogo = async () => {
        setUploadingLogo(true);
        try {
            const res = await queueApi.deleteLogo();
            const fresh = await queueApi.getState();
            onStateChange(fresh);
            onToast(res.message || 'Logo dikembalikan ke default.', 'success');
        } catch (err) {
            onToast(err.message || 'Gagal menghapus logo.', 'error');
        } finally {
            setUploadingLogo(false);
        }
    };

    const handleResetDefaults = async () => {
        setSaving(true);
        try {
            const res = await queueApi.resetSettingsDefaults();
            const fresh = await queueApi.getState();
            onStateChange(fresh);
            await loadAccess();
            onToast(res.message || 'Pengaturan dikembalikan ke default.', 'success');
        } catch (err) {
            onToast(err.message || 'Gagal mengembalikan default.', 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleSaveUser = async (userId) => {
        const draft = userDrafts[userId];
        if (!draft) return;
        setSavingUserId(userId);
        try {
            const payload = {
                username: draft.username.trim(),
                name: draft.name.trim(),
            };
            if (draft.password.trim() !== '') {
                payload.password = draft.password;
            }
            const res = await adminApi.updateUser(userId, payload);
            await loadAccess();
            onAuthRefresh?.();
            onToast(res.message || 'Akun berhasil diperbarui.', 'success');
        } catch (err) {
            onToast(err.message || 'Gagal memperbarui akun.', 'error');
        } finally {
            setSavingUserId(null);
        }
    };

    const handleRegenerateToken = async (number) => {
        if (
            !window.confirm(
                `Acak ulang token tautan untuk Konter ${number}? Tautan lama langsung tidak berlaku.`,
            )
        ) {
            return;
        }
        setRegenKey(String(number));
        try {
            const res = await adminApi.regenerateCounterToken(number);
            const fresh = await queueApi.getState();
            onStateChange(fresh);
            await loadAccess();
            onToast(res.message, 'success');
        } catch (err) {
            onToast(err.message || 'Gagal mengacak ulang token.', 'error');
        } finally {
            setRegenKey(null);
        }
    };

    const handleRegenerateAll = async () => {
        if (
            !window.confirm(
                'Acak ulang SEMUA token tautan Konter 1–10? Semua tautan lama akan langsung tidak berlaku.',
            )
        ) {
            return;
        }
        setRegenKey('all');
        try {
            const res = await adminApi.regenerateAllTokens();
            const fresh = await queueApi.getState();
            onStateChange(fresh);
            await loadAccess();
            onToast(res.message, 'success');
        } catch (err) {
            onToast(err.message || 'Gagal mengacak ulang semua token.', 'error');
        } finally {
            setRegenKey(null);
        }
    };

    const handleCopyCounterLink = async (counter) => {
        const fullUrl = `${window.location.origin}/konter/${counter.access_token}`;
        try {
            await navigator.clipboard.writeText(fullUrl);
            setCopiedCounter(counter.number);
            onToast(`Tautan ${counter.name} berhasil disalin.`, 'success');
            setTimeout(() => setCopiedCounter(null), 2000);
        } catch {
            onToast(fullUrl, 'success');
        }
    };

    const handleTestVoice = () => {
        announceQueueCall({
            ticketCode: formatPreview(0),
            counterName: form.counter_names['1'] || `${form.counter_label} 1`,
            voiceEnabled: true,
            bellSound: form.bell_sound,
            voiceName: form.voice_name,
            voiceRate: Number(form.voice_rate),
            voicePitch: Number(form.voice_pitch),
        });
    };

    const handleSelectVoiceStyle = (preset) => {
        setForm((prev) => ({
            ...prev,
            voice_style: preset.value,
            voice_rate: preset.rate,
            voice_pitch: preset.pitch,
        }));
    };

    return (
        <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
            <form onSubmit={handleSave} className="space-y-6">
                {/* Header Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#615F59]">
                            Konfigurasi Administrator
                        </p>
                        <h2 className="mt-0.5 text-xl font-bold tracking-tight text-[#141413]">
                            Identitas, Logo, Konter & Keamanan Akses
                        </h2>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            disabled={saving}
                            onClick={handleResetDefaults}
                            className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D1C8] bg-white px-3.5 py-2 text-xs font-medium text-[#4C4A45] transition-colors hover:border-[#141413] hover:text-[#141413] cursor-pointer"
                        >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Kembalikan Default</span>
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="inline-flex items-center gap-1.5 rounded-md bg-[#B83808] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#962C05] disabled:opacity-50 cursor-pointer"
                        >
                            <Save className="h-3.5 w-3.5" />
                            <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
                        </button>
                    </div>
                </div>

                {/* Section 1: Identity & Logo */}
                <section className="overflow-hidden rounded-lg border border-[#DEDBD3] bg-white">
                    <div className="border-b border-[#ECEAE2] bg-[#FAF9F6] px-5 py-3.5">
                        <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#141413]">
                            1. Identitas & Logo Antrian (Dapat Diubah Sewaktu-waktu)
                        </h3>
                    </div>

                    <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-12">
                        <div className="space-y-3 lg:col-span-5">
                            <p className="text-xs font-medium text-[#615F59]">
                                Pratinjau Header Display
                            </p>
                            <div className="rounded-lg border border-[#23272D] bg-[#13161A] p-4 text-[#F5F4F0]">
                                <div className="flex items-center gap-3.5">
                                    <BrandMark
                                        logoUrl={settings?.logo_url}
                                        title={form.app_title}
                                        size="lg"
                                        dark
                                    />
                                    <div className="min-w-0">
                                        <p className="truncate text-base font-bold">
                                            {form.app_title || 'Pelayanan Terpadu'}
                                        </p>
                                        <p className="truncate text-xs text-[#9A9FA8]">
                                            {form.app_subtitle || 'Sistem Pemanggilan Antrian Bergilir'}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 pt-1">
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".png,.jpg,.jpeg,.webp,.svg"
                                    onChange={handleLogoUpload}
                                    className="hidden"
                                />
                                <button
                                    type="button"
                                    disabled={uploadingLogo}
                                    onClick={() => fileInputRef.current?.click()}
                                    className="inline-flex items-center gap-1.5 rounded-md border border-[#141413] bg-[#141413] px-3 py-2 text-xs font-semibold text-white hover:bg-[#2B2B29] disabled:opacity-50 cursor-pointer"
                                >
                                    <Upload className="h-3.5 w-3.5" />
                                    <span>{uploadingLogo ? 'Mengunggah...' : 'Upload Logo Baru'}</span>
                                </button>
                                {settings?.has_custom_logo && (
                                    <button
                                        type="button"
                                        disabled={uploadingLogo}
                                        onClick={handleDeleteLogo}
                                        className="inline-flex items-center gap-1.5 rounded-md border border-[#E5C5C1] bg-[#FDF4F3] px-3 py-2 text-xs font-medium text-[#9A2E1B] hover:border-[#9A2E1B] cursor-pointer"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                        <span>Pakai Logo Default</span>
                                    </button>
                                )}
                            </div>
                            <p className="text-[11px] text-[#595751]">
                                Format PNG, JPG, WebP, atau SVG (maks. 2 MB).
                            </p>
                        </div>

                        <div className="space-y-4 lg:col-span-7">
                            <div>
                                <label className="block text-xs font-medium text-[#4C4A45]">
                                    Judul Antrian
                                </label>
                                <input
                                    type="text"
                                    required
                                    maxLength={120}
                                    value={form.app_title}
                                    onChange={(e) =>
                                        setForm((prev) => ({ ...prev, app_title: e.target.value }))
                                    }
                                    className="mt-1.5 w-full rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-[#4C4A45]">
                                    Subjudul / Nama Instansi / Acara
                                </label>
                                <input
                                    type="text"
                                    maxLength={180}
                                    value={form.app_subtitle}
                                    onChange={(e) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            app_subtitle: e.target.value,
                                        }))
                                    }
                                    className="mt-1.5 w-full rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-[#4C4A45]">
                                    Teks Berjalan (Running Text di Layar Display)
                                </label>
                                <textarea
                                    rows={2}
                                    maxLength={500}
                                    value={form.ticker_text}
                                    onChange={(e) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            ticker_text: e.target.value,
                                        }))
                                    }
                                    className="mt-1.5 w-full rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
                                />
                            </div>
                        </div>
                    </div>
                </section>

                {/* Section 2: Adjustable 1-10 Counters */}
                <section className="overflow-hidden rounded-lg border border-[#DEDBD3] bg-white">
                    <div className="border-b border-[#ECEAE2] bg-[#FAF9F6] px-5 py-3.5">
                        <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#141413]">
                            2. Konter Pemanggilan (Adjust 1–10 Konter)
                        </h3>
                    </div>

                    <div className="space-y-5 p-5">
                        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                            <div>
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-medium text-[#4C4A45]">
                                        Jumlah Konter Aktif
                                    </label>
                                    <span className="tabular-code text-sm font-bold text-[#B83808]">
                                        {form.active_counters} Konter
                                    </span>
                                </div>
                                <div className="mt-2 grid grid-cols-5 gap-1.5 sm:grid-cols-10">
                                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                                        <button
                                            key={num}
                                            type="button"
                                            onClick={() =>
                                                setForm((prev) => ({
                                                    ...prev,
                                                    active_counters: num,
                                                }))
                                            }
                                            className={`tabular-code h-9 rounded border text-xs font-semibold transition-colors cursor-pointer ${
                                                form.active_counters === num
                                                    ? 'border-[#B83808] bg-[#B83808] text-white'
                                                    : num < form.active_counters
                                                      ? 'border-[#D4D1C8] bg-[#F5F4F0] text-[#141413]'
                                                      : 'border-[#E6E4DC] bg-white text-[#595751] hover:border-[#141413]'
                                            }`}
                                        >
                                            {num}
                                        </button>
                                    ))}
                                </div>
                                <input
                                    type="range"
                                    min={1}
                                    max={10}
                                    value={form.active_counters}
                                    onChange={(e) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            active_counters: Number(e.target.value),
                                        }))
                                    }
                                    className="mt-3 w-full accent-[#D9480F]"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-[#4C4A45]">
                                    Sebutan Umum Konter
                                </label>
                                <input
                                    type="text"
                                    required
                                    maxLength={40}
                                    value={form.counter_label}
                                    onChange={(e) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            counter_label: e.target.value,
                                        }))
                                    }
                                    className="mt-1.5 w-full rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
                                />
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                    {COUNTER_LABEL_PRESETS.map((preset) => (
                                        <button
                                            key={preset}
                                            type="button"
                                            onClick={() => handleCounterLabelPreset(preset)}
                                            className={`rounded border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                                                form.counter_label === preset
                                                    ? 'border-[#141413] bg-[#141413] text-white'
                                                    : 'border-[#DEDBD3] bg-[#FAF9F6] text-[#4C4A45] hover:border-[#141413]'
                                            }`}
                                        >
                                            {preset}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="border-t border-[#ECEAE2] pt-4">
                            <p className="mb-3 text-xs font-medium text-[#4C4A45]">
                                Nama Masing-masing Konter Aktif (1–{form.active_counters})
                            </p>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                                {Array.from({ length: form.active_counters }, (_, idx) => {
                                    const num = idx + 1;
                                    const key = String(num);
                                    return (
                                        <div key={key}>
                                            <label className="tabular-code block text-[11px] font-medium text-[#615F59]">
                                                #{String(num).padStart(2, '0')}
                                            </label>
                                            <input
                                                type="text"
                                                maxLength={60}
                                                value={form.counter_names[key] ?? ''}
                                                onChange={(e) =>
                                                    setForm((prev) => ({
                                                        ...prev,
                                                        counter_names: {
                                                            ...prev.counter_names,
                                                            [key]: e.target.value,
                                                        },
                                                    }))
                                                }
                                                placeholder={`${form.counter_label} ${num}`}
                                                className="mt-1 w-full rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-2.5 py-1.5 text-xs text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
                                            />
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </section>

                {/* Section 3 & 4: Number Format + Audio */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <section className="overflow-hidden rounded-lg border border-[#DEDBD3] bg-white">
                        <div className="border-b border-[#ECEAE2] bg-[#FAF9F6] px-5 py-3.5">
                            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#141413]">
                                3. Format Nomor Antrian
                            </h3>
                        </div>

                        <div className="space-y-4 p-5">
                            <div className="grid grid-cols-3 gap-3">
                                <div>
                                    <label className="block text-xs font-medium text-[#4C4A45]">
                                        Prefix
                                    </label>
                                    <input
                                        type="text"
                                        maxLength={10}
                                        value={form.queue_prefix}
                                        onChange={(e) =>
                                            setForm((prev) => ({
                                                ...prev,
                                                queue_prefix: e.target.value
                                                    .replace(/[^A-Za-z0-9]/g, '')
                                                    .toUpperCase(),
                                            }))
                                        }
                                        placeholder="A"
                                        className="tabular-code mt-1.5 w-full rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-3 py-2 text-sm font-semibold uppercase text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-[#4C4A45]">
                                        Digit
                                    </label>
                                    <select
                                        value={form.queue_digits}
                                        onChange={(e) =>
                                            setForm((prev) => ({
                                                ...prev,
                                                queue_digits: Number(e.target.value),
                                            }))
                                        }
                                        className="tabular-code mt-1.5 w-full rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-3 py-2 text-sm font-semibold text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
                                    >
                                        <option value={2}>2 digit</option>
                                        <option value={3}>3 digit</option>
                                        <option value={4}>4 digit</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-[#4C4A45]">
                                        Nomor Awal
                                    </label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={9999}
                                        value={form.queue_start_number}
                                        onChange={(e) =>
                                            setForm((prev) => ({
                                                ...prev,
                                                queue_start_number: Number(e.target.value),
                                            }))
                                        }
                                        className="tabular-code mt-1.5 w-full rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-3 py-2 text-sm font-semibold text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
                                    />
                                </div>
                            </div>

                            <div className="rounded-md border border-[#ECEAE2] bg-[#FAF9F6] px-4 py-3">
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#615F59]">
                                    Pratinjau Urutan Nomor
                                </p>
                                <div className="mt-1.5 flex items-center gap-2">
                                    {[0, 1, 2].map((i) => (
                                        <span
                                            key={i}
                                            className="tabular-code rounded border border-[#D4D1C8] bg-white px-2.5 py-1 text-sm font-bold text-[#141413]"
                                        >
                                            {formatPreview(i)}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </section>

                    <section className="overflow-hidden rounded-lg border border-[#DEDBD3] bg-white">
                        <div className="border-b border-[#ECEAE2] bg-[#FAF9F6] px-5 py-3.5">
                            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#141413]">
                                4. Audio, Bel Pembuka & Pilihan Suara
                            </h3>
                        </div>

                        <div className="space-y-4 p-5">
                            <label className="flex items-center justify-between gap-3 rounded-md border border-[#ECEAE2] bg-[#FAF9F6] px-4 py-3 cursor-pointer">
                                <div>
                                    <p className="text-xs font-semibold text-[#141413]">
                                        Suara Pemanggilan Otomatis (Bahasa Indonesia)
                                    </p>
                                    <p className="text-[11px] text-[#615F59]">
                                        Memainkan bel pembuka lalu memanggil nomor & konter tujuan
                                    </p>
                                </div>
                                <input
                                    type="checkbox"
                                    checked={form.voice_enabled}
                                    onChange={(e) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            voice_enabled: e.target.checked,
                                        }))
                                    }
                                    className="h-4 w-4 accent-[#B83808]"
                                />
                            </label>

                            {/* Bell Sound Selector */}
                            <div>
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-medium text-[#4C4A45]">
                                        Suara Bel Sebelum Panggilan
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => playBell(form.bell_sound)}
                                        className="text-[11px] font-semibold text-[#B83808] hover:underline cursor-pointer"
                                    >
                                        Tes Bel Saja
                                    </button>
                                </div>
                                <div className="mt-2 grid grid-cols-2 gap-2">
                                    {BELL_OPTIONS.map((opt) => {
                                        const active = form.bell_sound === opt.value;
                                        return (
                                            <button
                                                key={opt.value}
                                                type="button"
                                                onClick={() => {
                                                    setForm((prev) => ({
                                                        ...prev,
                                                        bell_sound: opt.value,
                                                    }));
                                                    playBell(opt.value);
                                                }}
                                                className={`rounded-md border px-3 py-2 text-left transition-colors cursor-pointer ${
                                                    active
                                                        ? 'border-[#141413] bg-[#141413] text-white'
                                                        : 'border-[#DEDBD3] bg-[#FAF9F6] text-[#141413] hover:border-[#141413]'
                                                }`}
                                            >
                                                <p className="text-xs font-semibold">{opt.label}</p>
                                                <p
                                                    className={`mt-0.5 text-[10px] ${
                                                        active ? 'text-[#D4D1C8]' : 'text-[#595751]'
                                                    }`}
                                                >
                                                    {opt.desc}
                                                </p>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Voice Style Presets */}
                            <div>
                                <p className="text-xs font-medium text-[#4C4A45]">
                                    Karakter Suara Pemanggilan
                                </p>
                                <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                                    {VOICE_STYLE_PRESETS.map((preset) => {
                                        const active = form.voice_style === preset.value;
                                        return (
                                            <button
                                                key={preset.value}
                                                type="button"
                                                onClick={() => handleSelectVoiceStyle(preset)}
                                                className={`rounded border px-2.5 py-2 text-[11px] font-semibold transition-colors cursor-pointer ${
                                                    active
                                                        ? 'border-[#B83808] bg-[#B83808] text-white'
                                                        : 'border-[#DEDBD3] bg-[#FAF9F6] text-[#4C4A45] hover:border-[#141413] hover:text-[#141413]'
                                                }`}
                                            >
                                                {preset.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Specific OS / Browser Voice Picker */}
                            <div>
                                <label
                                    htmlFor="settings-voice-name"
                                    className="block text-xs font-medium text-[#4C4A45]"
                                >
                                    Pilihan Suara Perangkat / Browser
                                </label>
                                <select
                                    id="settings-voice-name"
                                    value={form.voice_name}
                                    onChange={(e) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            voice_name: e.target.value,
                                        }))
                                    }
                                    className="mt-1.5 w-full rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-3 py-2 text-xs text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
                                >
                                    <option value="">Otomatis (Suara Indonesia Terbaik)</option>
                                    {availableVoices.map((v) => (
                                        <option key={`${v.name}-${v.lang}`} value={v.name}>
                                            {v.isIndonesian ? '[ID] ' : ''}
                                            {v.name} ({v.lang})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Fine-tune Speed & Pitch */}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-medium text-[#4C4A45]">Kecepatan</span>
                                        <span className="tabular-code font-semibold text-[#141413]">
                                            {Number(form.voice_rate).toFixed(2)}×
                                        </span>
                                    </div>
                                    <input
                                        type="range"
                                        min={0.7}
                                        max={1.25}
                                        step={0.02}
                                        value={form.voice_rate}
                                        onChange={(e) =>
                                            setForm((prev) => ({
                                                ...prev,
                                                voice_rate: Number(e.target.value),
                                            }))
                                        }
                                        className="mt-1.5 w-full accent-[#141413]"
                                    />
                                </div>

                                <div>
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-medium text-[#4C4A45]">Nada / Pitch</span>
                                        <span className="tabular-code font-semibold text-[#141413]">
                                            {Number(form.voice_pitch).toFixed(2)}
                                        </span>
                                    </div>
                                    <input
                                        type="range"
                                        min={0.7}
                                        max={1.3}
                                        step={0.02}
                                        value={form.voice_pitch}
                                        onChange={(e) =>
                                            setForm((prev) => ({
                                                ...prev,
                                                voice_pitch: Number(e.target.value),
                                            }))
                                        }
                                        className="mt-1.5 w-full accent-[#141413]"
                                    />
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={handleTestVoice}
                                className="inline-flex items-center gap-2 rounded-md border border-[#141413] bg-white px-3.5 py-2 text-xs font-semibold text-[#141413] transition-colors hover:bg-[#141413] hover:text-white cursor-pointer"
                            >
                                <Volume2 className="h-3.5 w-3.5" />
                                <span>Uji Bel & Suara Pemanggilan ({formatPreview(0)})</span>
                            </button>
                        </div>
                    </section>
                </div>
            </form>

            {/* Section 5: Security — Accounts & UUID Counter Tokens (independent forms) */}
            {accessData && (
                <section className="mt-6 overflow-hidden rounded-lg border border-[#DEDBD3] bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEAE2] bg-[#FAF9F6] px-5 py-3.5">
                        <div className="flex items-center gap-2">
                            <ShieldCheck className="h-4 w-4 text-[#B83808]" />
                            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#141413]">
                                5. Keamanan Akun Login & Token Tautan Konter (UUID)
                            </h3>
                        </div>
                        <button
                            type="button"
                            disabled={regenKey !== null}
                            onClick={handleRegenerateAll}
                            className="inline-flex items-center gap-1.5 rounded-md border border-[#E5C5C1] bg-[#FDF4F3] px-3 py-1.5 text-xs font-semibold text-[#9A2E1B] hover:border-[#9A2E1B] disabled:opacity-40 cursor-pointer"
                        >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <span>Acak Ulang Semua Token (1–10)</span>
                        </button>
                    </div>

                    <div className="divide-y divide-[#ECEAE2]">
                        {/* Admin Account Row */}
                        {accessData.admin && userDrafts[accessData.admin.id] && (
                            <div className="p-5">
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B83808]">
                                    Akun Administrator
                                </p>
                                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-12">
                                    <div className="sm:col-span-3">
                                        <label className="block text-[11px] text-[#615F59]">
                                            Username Admin
                                        </label>
                                        <input
                                            type="text"
                                            value={userDrafts[accessData.admin.id].username}
                                            onChange={(e) =>
                                                setUserDrafts((prev) => ({
                                                    ...prev,
                                                    [accessData.admin.id]: {
                                                        ...prev[accessData.admin.id],
                                                        username: e.target.value,
                                                    },
                                                }))
                                            }
                                            className="tabular-code mt-1 w-full rounded border border-[#D4D1C8] bg-[#FAF9F6] px-2.5 py-1.5 text-xs focus:border-[#141413] focus:bg-white focus:outline-none"
                                        />
                                    </div>
                                    <div className="sm:col-span-3">
                                        <label className="block text-[11px] text-[#615F59]">
                                            Nama Tampilan
                                        </label>
                                        <input
                                            type="text"
                                            value={userDrafts[accessData.admin.id].name}
                                            onChange={(e) =>
                                                setUserDrafts((prev) => ({
                                                    ...prev,
                                                    [accessData.admin.id]: {
                                                        ...prev[accessData.admin.id],
                                                        name: e.target.value,
                                                    },
                                                }))
                                            }
                                            className="mt-1 w-full rounded border border-[#D4D1C8] bg-[#FAF9F6] px-2.5 py-1.5 text-xs focus:border-[#141413] focus:bg-white focus:outline-none"
                                        />
                                    </div>
                                    <div className="sm:col-span-4">
                                        <label className="block text-[11px] text-[#615F59]">
                                            Password Baru (kosongkan jika tidak ubah)
                                        </label>
                                        <input
                                            type="password"
                                            placeholder="Min. 6 karakter"
                                            value={userDrafts[accessData.admin.id].password}
                                            onChange={(e) =>
                                                setUserDrafts((prev) => ({
                                                    ...prev,
                                                    [accessData.admin.id]: {
                                                        ...prev[accessData.admin.id],
                                                        password: e.target.value,
                                                    },
                                                }))
                                            }
                                            className="mt-1 w-full rounded border border-[#D4D1C8] bg-[#FAF9F6] px-2.5 py-1.5 text-xs focus:border-[#141413] focus:bg-white focus:outline-none"
                                        />
                                    </div>
                                    <div className="flex items-end sm:col-span-2">
                                        <button
                                            type="button"
                                            disabled={savingUserId === accessData.admin.id}
                                            onClick={() => handleSaveUser(accessData.admin.id)}
                                            className="w-full rounded bg-[#141413] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2B2B29] disabled:opacity-40 cursor-pointer"
                                        >
                                            {savingUserId === accessData.admin.id
                                                ? 'Menyimpan...'
                                                : 'Simpan'}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Counter Accounts & UUID Links Table */}
                        <div className="p-5">
                            <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-[#615F59]">
                                Akun Petugas & Token Tautan Per Konter (1–10)
                            </p>
                            <div className="divide-y divide-[#EFECE6] rounded-lg border border-[#EAE7DF]">
                                {(accessData.counters || []).map((c) => {
                                    const op = c.operator;
                                    const draft = op ? userDrafts[op.id] : null;
                                    const shortToken = `${c.access_token.slice(0, 8)}…${c.access_token.slice(-6)}`;

                                    return (
                                        <div
                                            key={c.number}
                                            className={`grid grid-cols-1 items-center gap-3 p-3.5 lg:grid-cols-12 ${
                                                c.is_active ? 'bg-white' : 'bg-[#FAF9F6] opacity-75'
                                            }`}
                                        >
                                            <div className="lg:col-span-3">
                                                <div className="flex items-center gap-2">
                                                    <span className="tabular-code flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[#141413] text-[11px] font-bold text-white">
                                                        {String(c.number).padStart(2, '0')}
                                                    </span>
                                                    <span className="truncate text-xs font-bold text-[#141413]">
                                                        {c.name}
                                                    </span>
                                                    <span
                                                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                                            c.is_active
                                                                ? 'bg-[#EDF7F4] text-[#0F5C52]'
                                                                : 'bg-[#ECEAE2] text-[#615F59]'
                                                        }`}
                                                    >
                                                        {c.is_active ? 'Aktif' : 'Off'}
                                                    </span>
                                                </div>
                                                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#615F59]">
                                                    <KeyRound className="h-3 w-3 shrink-0" />
                                                    <span className="tabular-code truncate">
                                                        /konter/{shortToken}
                                                    </span>
                                                </div>
                                            </div>

                                            {op && draft && (
                                                <>
                                                    <div className="lg:col-span-2">
                                                        <input
                                                            type="text"
                                                            aria-label={`Username Konter ${c.number}`}
                                                            value={draft.username}
                                                            onChange={(e) =>
                                                                setUserDrafts((prev) => ({
                                                                    ...prev,
                                                                    [op.id]: {
                                                                        ...prev[op.id],
                                                                        username: e.target.value,
                                                                    },
                                                                }))
                                                            }
                                                            className="tabular-code w-full rounded border border-[#D4D1C8] bg-[#FAF9F6] px-2.5 py-1.5 text-xs focus:border-[#141413] focus:bg-white focus:outline-none"
                                                        />
                                                    </div>
                                                    <div className="lg:col-span-3">
                                                        <input
                                                            type="password"
                                                            aria-label={`Password Baru Konter ${c.number}`}
                                                            placeholder="Password baru (opsional)"
                                                            value={draft.password}
                                                            onChange={(e) =>
                                                                setUserDrafts((prev) => ({
                                                                    ...prev,
                                                                    [op.id]: {
                                                                        ...prev[op.id],
                                                                        password: e.target.value,
                                                                    },
                                                                }))
                                                            }
                                                            className="w-full rounded border border-[#D4D1C8] bg-[#FAF9F6] px-2.5 py-1.5 text-xs focus:border-[#141413] focus:bg-white focus:outline-none"
                                                        />
                                                    </div>
                                                    <div className="flex flex-wrap items-center justify-end gap-1.5 lg:col-span-4">
                                                        <button
                                                            type="button"
                                                            disabled={savingUserId === op.id}
                                                            onClick={() => handleSaveUser(op.id)}
                                                            className="rounded bg-[#141413] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#2B2B29] disabled:opacity-40 cursor-pointer"
                                                        >
                                                            {savingUserId === op.id
                                                                ? '...'
                                                                : 'Simpan Akun'}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleCopyCounterLink(c)}
                                                            className="inline-flex items-center gap-1 rounded border border-[#D4D1C8] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#141413] hover:border-[#141413] cursor-pointer"
                                                        >
                                                            {copiedCounter === c.number ? (
                                                                <Check className="h-3 w-3 text-[#0F766E]" />
                                                            ) : (
                                                                <Copy className="h-3 w-3 text-[#615F59]" />
                                                            )}
                                                            <span>
                                                                {copiedCounter === c.number
                                                                    ? 'Disalin'
                                                                    : 'Link'}
                                                            </span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={regenKey !== null}
                                                            onClick={() =>
                                                                handleRegenerateToken(c.number)
                                                            }
                                                            title="Acak ulang token UUID konter ini"
                                                            className="inline-flex items-center gap-1 rounded border border-[#D4D1C8] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#4C4A45] hover:border-[#9A2E1B] hover:text-[#9A2E1B] disabled:opacity-40 cursor-pointer"
                                                        >
                                                            <RefreshCw className="h-3 w-3" />
                                                            <span>Acak</span>
                                                        </button>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </section>
            )}
        </main>
    );
}
