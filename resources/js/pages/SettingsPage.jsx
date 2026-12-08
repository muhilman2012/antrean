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

const DISPLAY_THEME_OPTIONS = [
    { value: 'sand', label: 'Krem Hangat', swatch: '#DDD6C7' },
    { value: 'slate', label: 'Abu Batu', swatch: '#CFD5DD' },
    { value: 'sage', label: 'Hijau Sage', swatch: '#CFDAD3' },
    { value: 'dark', label: 'Gelap', swatch: '#15181D' },
];

const DISPLAY_SCALE_PRESETS = [
    {
        label: 'Laptop / vMix 1080p',
        values: {
            global_scale: 90,
            counter_title_scale: 95,
            ticket_code_scale: 95,
            ticker_scale: 95,
        },
    },
    {
        label: 'Standar (100%)',
        values: {
            global_scale: 100,
            counter_title_scale: 100,
            ticket_code_scale: 100,
            ticker_scale: 100,
        },
    },
    {
        label: 'TV Besar 65–80"',
        values: {
            global_scale: 115,
            counter_title_scale: 120,
            ticket_code_scale: 110,
            ticker_scale: 120,
        },
    },
];

const DEFAULT_DISPLAY_PREFS = {
    theme: 'sand',
    global_scale: 100,
    counter_title_scale: 100,
    ticket_code_scale: 100,
    ticker_scale: 100,
    hide_controls: false,
};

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
        display_prefs: { ...DEFAULT_DISPLAY_PREFS },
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
    const [isDirty, setIsDirty] = useState(false);
    const syncedVersionRef = useRef(null);

    // Security: Counter accounts & UUID counter tokens
    const [accessData, setAccessData] = useState(null);
    const [userDrafts, setUserDrafts] = useState({});
    const [savingUserId, setSavingUserId] = useState(null);
    const [regenKey, setRegenKey] = useState(null);
    const [copiedCounter, setCopiedCounter] = useState(null);

    const buildFormFromSettings = useCallback(
        (s) => ({
            app_title: s.app_title || '',
            app_subtitle: s.app_subtitle || '',
            queue_prefix: s.queue_prefix ?? 'A',
            queue_digits: s.queue_digits ?? 3,
            queue_start_number: s.queue_start_number ?? 1,
            active_counters: s.active_counters ?? 4,
            counter_label: s.counter_label || 'Konter',
            counter_names: { ...(s.counter_names || {}) },
            ticker_text: s.ticker_text || '',
            voice_enabled: s.voice_enabled ?? true,
            bell_sound: s.bell_sound || 'classic_chime',
            voice_style: s.voice_style || 'natural',
            voice_name: s.voice_name || '',
            voice_rate: s.voice_rate ?? 0.95,
            voice_pitch: s.voice_pitch ?? 1.0,
            display_prefs: {
                ...DEFAULT_DISPLAY_PREFS,
                ...(s.display_prefs || {}),
            },
        }),
        [],
    );

    const updateForm = useCallback((updater) => {
        setIsDirty(true);
        setForm((prev) => (typeof updater === 'function' ? updater(prev) : updater));
    }, []);

    const loadAccess = useCallback(async () => {
        try {
            const data = await adminApi.getAccess();
            setAccessData(data);
            const drafts = {};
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

    // Sync form from server settings ONLY on initial mount or when updated_at genuinely changes
    // while there are no unsaved local edits (prevents 2-second polling from resetting form inputs!)
    useEffect(() => {
        if (!settings) return;
        const versionKey = settings.updated_at || `id-${settings.id}`;
        if (syncedVersionRef.current === null) {
            syncedVersionRef.current = versionKey;
            setForm(buildFormFromSettings(settings));
            return;
        }
        if (syncedVersionRef.current !== versionKey && !isDirty) {
            syncedVersionRef.current = versionKey;
            setForm(buildFormFromSettings(settings));
        }
    }, [settings, isDirty, buildFormFromSettings]);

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
        updateForm((prev) => ({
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
                display_prefs: {
                    ...DEFAULT_DISPLAY_PREFS,
                    ...(form.display_prefs || {}),
                    global_scale: Number(form.display_prefs?.global_scale ?? 100),
                    counter_title_scale: Number(form.display_prefs?.counter_title_scale ?? 100),
                    ticket_code_scale: Number(form.display_prefs?.ticket_code_scale ?? 100),
                    ticker_scale: Number(form.display_prefs?.ticker_scale ?? 100),
                    hide_controls: Boolean(form.display_prefs?.hide_controls),
                },
            });
            const fresh = await queueApi.getState();
            onStateChange(fresh);
            if (fresh?.settings) {
                syncedVersionRef.current =
                    fresh.settings.updated_at || `id-${fresh.settings.id}`;
                setForm(buildFormFromSettings(fresh.settings));
            }
            setIsDirty(false);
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
            if (fresh?.settings) {
                syncedVersionRef.current =
                    fresh.settings.updated_at || `id-${fresh.settings.id}`;
                setForm(buildFormFromSettings(fresh.settings));
            }
            setIsDirty(false);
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

    const counterLabel = form.counter_label?.trim() || settings?.counter_label || 'Konter';
    const counterLabelLower = counterLabel.toLowerCase();
    const counterSlug = settings?.counter_slug || 'konter';
    const previewSlug =
        counterLabel
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '') || 'konter';

    const handleRegenerateToken = async (number) => {
        if (
            !window.confirm(
                `Acak ulang token tautan untuk ${counterLabel} ${number}? Tautan lama langsung tidak berlaku.`,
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
                `Acak ulang SEMUA token tautan ${counterLabel} 1–10? Semua tautan lama akan langsung tidak berlaku.`,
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
        const fullUrl = `${window.location.origin}/${counterSlug}/${counter.access_token}`;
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
        updateForm((prev) => ({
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
                            Identitas, Logo, {counterLabel} & Keamanan Akses
                        </h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {isDirty && (
                            <span className="rounded border border-[#F2C3AE] bg-[#FEF3EE] px-2.5 py-1 text-[11px] font-semibold text-[#B83808]">
                                Perubahan belum disimpan
                            </span>
                        )}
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
                                        updateForm((prev) => ({ ...prev, app_title: e.target.value }))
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
                                        updateForm((prev) => ({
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
                                        updateForm((prev) => ({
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
                            2. {counterLabel} Pemanggilan (Adjust 1–10 {counterLabel})
                        </h3>
                    </div>

                    <div className="space-y-5 p-5">
                        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                            <div>
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-medium text-[#4C4A45]">
                                        Jumlah {counterLabel} Aktif
                                    </label>
                                    <span className="tabular-code text-sm font-bold text-[#B83808]">
                                        {form.active_counters} {counterLabel}
                                    </span>
                                </div>
                                <div className="mt-2 grid grid-cols-5 gap-1.5 sm:grid-cols-10">
                                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                                        <button
                                            key={num}
                                            type="button"
                                            onClick={() =>
                                                updateForm((prev) => ({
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
                                        updateForm((prev) => ({
                                            ...prev,
                                            active_counters: Number(e.target.value),
                                        }))
                                    }
                                    className="mt-3 w-full accent-[#D9480F]"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-[#4C4A45]">
                                    Sebutan Umum (Navbar, Tampilan & Link URL)
                                </label>
                                <input
                                    type="text"
                                    required
                                    maxLength={40}
                                    value={form.counter_label}
                                    onChange={(e) =>
                                        updateForm((prev) => ({
                                            ...prev,
                                            counter_label: e.target.value,
                                        }))
                                    }
                                    className="mt-1.5 w-full rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
                                />
                                <p className="mt-1.5 text-[11px] text-[#595751]">
                                    Format tautan URL:{' '}
                                    <span className="tabular-code font-semibold text-[#141413]">
                                        /{previewSlug}/{'{uuid}'}
                                    </span>
                                </p>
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
                                Nama Masing-masing {counterLabel} Aktif (1–{form.active_counters})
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
                                                    updateForm((prev) => ({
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
                                            updateForm((prev) => ({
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
                                            updateForm((prev) => ({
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
                                            updateForm((prev) => ({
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
                                        Memainkan bel pembuka lalu memanggil nomor & {counterLabelLower} tujuan
                                    </p>
                                </div>
                                <input
                                    type="checkbox"
                                    checked={form.voice_enabled}
                                    onChange={(e) =>
                                        updateForm((prev) => ({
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
                                                    updateForm((prev) => ({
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
                                        updateForm((prev) => ({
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
                                            updateForm((prev) => ({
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
                                            updateForm((prev) => ({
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

                {/* Section 5: Live Display TV & vMix Sizing Controls */}
                <section className="overflow-hidden rounded-lg border border-[#DEDBD3] bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEAE2] bg-[#FAF9F6] px-5 py-3.5">
                        <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#141413]">
                            5. Skala & Tema Layar Display TV / vMix (Sinkron Otomatis)
                        </h3>
                        <span className="tabular-code text-[11px] text-[#595751]">
                            URL bersih vMix: /display?clean=1
                        </span>
                    </div>

                    <div className="space-y-5 p-5">
                        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                            <div>
                                <p className="text-xs font-medium text-[#4C4A45]">
                                    Tema Warna Display (Anti-Silau & Anti-Shadow)
                                </p>
                                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                                    {DISPLAY_THEME_OPTIONS.map((opt) => {
                                        const active =
                                            (form.display_prefs?.theme || 'sand') === opt.value;
                                        return (
                                            <button
                                                key={opt.value}
                                                type="button"
                                                onClick={() =>
                                                    updateForm((prev) => ({
                                                        ...prev,
                                                        display_prefs: {
                                                            ...DEFAULT_DISPLAY_PREFS,
                                                            ...(prev.display_prefs || {}),
                                                            theme: opt.value,
                                                        },
                                                    }))
                                                }
                                                className={`flex items-center gap-2 rounded-md border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                                                    active
                                                        ? 'border-[#141413] bg-[#141413] text-white'
                                                        : 'border-[#DEDBD3] bg-[#FAF9F6] text-[#141413] hover:border-[#141413]'
                                                }`}
                                            >
                                                <span
                                                    className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/30"
                                                    style={{ backgroundColor: opt.swatch }}
                                                />
                                                <span className="truncate">{opt.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div>
                                <p className="text-xs font-medium text-[#4C4A45]">
                                    Preset Ukuran Layar Cepat
                                </p>
                                <div className="mt-2 grid grid-cols-3 gap-2">
                                    {DISPLAY_SCALE_PRESETS.map((preset) => (
                                        <button
                                            key={preset.label}
                                            type="button"
                                            onClick={() =>
                                                updateForm((prev) => ({
                                                    ...prev,
                                                    display_prefs: {
                                                        ...DEFAULT_DISPLAY_PREFS,
                                                        ...(prev.display_prefs || {}),
                                                        ...preset.values,
                                                    },
                                                }))
                                            }
                                            className="rounded-md border border-[#DEDBD3] bg-[#FAF9F6] px-2.5 py-2 text-[11px] font-semibold text-[#141413] transition-colors hover:border-[#141413] hover:bg-white cursor-pointer"
                                        >
                                            {preset.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
                            ].map((slider) => {
                                const val =
                                    form.display_prefs?.[slider.key] ??
                                    DEFAULT_DISPLAY_PREFS[slider.key];
                                return (
                                    <div
                                        key={slider.key}
                                        className="rounded-md border border-[#ECEAE2] bg-[#FAF9F6] p-3"
                                    >
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="font-medium text-[#4C4A45]">
                                                {slider.label}
                                            </span>
                                            <span className="tabular-code font-bold text-[#141413]">
                                                {val}%
                                            </span>
                                        </div>
                                        <input
                                            type="range"
                                            min={slider.min}
                                            max={slider.max}
                                            step={5}
                                            value={val}
                                            onChange={(e) =>
                                                updateForm((prev) => ({
                                                    ...prev,
                                                    display_prefs: {
                                                        ...DEFAULT_DISPLAY_PREFS,
                                                        ...(prev.display_prefs || {}),
                                                        [slider.key]: Number(e.target.value),
                                                    },
                                                }))
                                            }
                                            className="mt-2 w-full accent-[#B83808]"
                                        />
                                    </div>
                                );
                            })}
                        </div>

                        <label className="flex items-center justify-between gap-3 rounded-md border border-[#ECEAE2] bg-[#FAF9F6] px-4 py-3 cursor-pointer">
                            <div>
                                <p className="text-xs font-semibold text-[#141413]">
                                    Mode Bersih vMix / TV (Sembunyikan Tombol Kontrol Display)
                                </p>
                                <p className="text-[11px] text-[#615F59]">
                                    Menyembunyikan tombol tema, suara, dan fullscreen di pojok kanan
                                    atas layar Display agar tampilan ke TV/vMix bersih total.
                                </p>
                            </div>
                            <input
                                type="checkbox"
                                checked={Boolean(form.display_prefs?.hide_controls)}
                                onChange={(e) =>
                                    updateForm((prev) => ({
                                        ...prev,
                                        display_prefs: {
                                            ...DEFAULT_DISPLAY_PREFS,
                                            ...(prev.display_prefs || {}),
                                            hide_controls: e.target.checked,
                                        },
                                    }))
                                }
                                className="h-4 w-4 accent-[#B83808]"
                            />
                        </label>
                    </div>
                </section>
            </form>

            {/* Section 6: Security — Counter Accounts & UUID Counter Tokens (independent forms) */}
            {accessData && (
                <section className="mt-6 overflow-hidden rounded-lg border border-[#DEDBD3] bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEAE2] bg-[#FAF9F6] px-5 py-3.5">
                        <div className="flex items-center gap-2">
                            <ShieldCheck className="h-4 w-4 text-[#B83808]" />
                            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#141413]">
                                6. Akun Petugas & Token Tautan {counterLabel} (UUID)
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

                    <div>
                        {/* Counter Accounts & UUID Links Table */}
                        <div className="p-5">
                            <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-[#615F59]">
                                Akun Petugas & Token Tautan Per {counterLabel} (1–10)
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
                                                        /{counterSlug}/{shortToken}
                                                    </span>
                                                </div>
                                            </div>

                                            {op && draft && (
                                                <>
                                                    <div className="lg:col-span-2">
                                                        <input
                                                            type="text"
                                                            aria-label={`Username ${counterLabel} ${c.number}`}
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
                                                            aria-label={`Password Baru ${counterLabel} ${c.number}`}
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
                                                            title={`Acak ulang token UUID ${counterLabelLower} ini`}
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
