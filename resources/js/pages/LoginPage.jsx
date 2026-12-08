import React, { useMemo, useState } from 'react';
import { Lock, Monitor, ShieldCheck, Ticket, UserCheck } from 'lucide-react';
import BrandMark from '../components/BrandMark';
import { authApi } from '../lib/api';

export default function LoginPage({
    identity,
    pendingCounterToken = null,
    onLoginSuccess,
    onNavigate,
}) {
    const counterLabel = identity?.counter_label || 'Konter';
    const counterOptions = useMemo(() => {
        if (Array.isArray(identity?.active_counter_options) && identity.active_counter_options.length > 0) {
            return identity.active_counter_options;
        }
        const total = Math.max(1, Math.min(10, Number(identity?.active_counters) || 4));
        return Array.from({ length: total }, (_, idx) => ({
            number: idx + 1,
            name: `${counterLabel} ${idx + 1}`,
        }));
    }, [identity?.active_counter_options, identity?.active_counters, counterLabel]);

    const [loginMode, setLoginMode] = useState(pendingCounterToken ? 'counter' : 'counter');
    const [selectedCounter, setSelectedCounter] = useState('');
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    const handleModeSwitch = (mode) => {
        setLoginMode(mode);
        setError('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSubmitting(true);

        try {
            const payload = {
                username: username.trim(),
                password,
                remember: true,
                login_mode: pendingCounterToken ? undefined : loginMode,
                counter_token: pendingCounterToken || undefined,
                counter_number:
                    !pendingCounterToken && loginMode === 'counter' && selectedCounter
                        ? Number(selectedCounter)
                        : undefined,
            };

            const res = await authApi.login(payload);
            onLoginSuccess(res.user, res.redirect_to);
        } catch (err) {
            setError(err.message || 'Gagal masuk. Periksa kembali username dan password Anda.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="flex min-h-screen flex-col justify-between bg-[#F5F4F0] px-4 py-10 text-[#141413]">
            <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
                <div className="overflow-hidden rounded-xl border border-[#DEDBD3] bg-white">
                    {/* Brand Header */}
                    <div className="border-b border-[#ECEAE2] bg-[#FAF9F6] px-6 py-5">
                        <div className="flex items-center gap-3.5">
                            <BrandMark
                                logoUrl={identity?.logo_url}
                                title={identity?.app_title}
                                size="md"
                            />
                            <div className="min-w-0">
                                <h1 className="truncate text-base font-bold tracking-tight text-[#141413]">
                                    {identity?.app_title || 'Pelayanan Terpadu'}
                                </h1>
                                <p className="truncate text-xs text-[#615F59]">
                                    {identity?.app_subtitle || 'Sistem Pemanggilan Antrian Bergilir'}
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="p-6">
                        {!pendingCounterToken ? (
                            <div
                                role="tablist"
                                aria-label="Pilih Jenis Login"
                                className="mb-5 grid grid-cols-2 gap-1 rounded-md border border-[#DEDBD3] bg-[#EAE8E1] p-1"
                            >
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={loginMode === 'counter'}
                                    onClick={() => handleModeSwitch('counter')}
                                    className={`inline-flex items-center justify-center gap-1.5 rounded px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                                        loginMode === 'counter'
                                            ? 'bg-[#141413] text-white'
                                            : 'text-[#4C4A45] hover:bg-white/70 hover:text-[#141413]'
                                    }`}
                                >
                                    <UserCheck className="h-3.5 w-3.5" />
                                    <span>Login {counterLabel}</span>
                                </button>
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={loginMode === 'admin'}
                                    onClick={() => handleModeSwitch('admin')}
                                    className={`inline-flex items-center justify-center gap-1.5 rounded px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                                        loginMode === 'admin'
                                            ? 'bg-[#141413] text-white'
                                            : 'text-[#4C4A45] hover:bg-white/70 hover:text-[#141413]'
                                    }`}
                                >
                                    <ShieldCheck className="h-3.5 w-3.5" />
                                    <span>Login Admin</span>
                                </button>
                            </div>
                        ) : (
                            <div className="mb-5 inline-flex items-center gap-1.5 rounded border border-[#E6E4DC] bg-[#FAF9F6] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#4C4A45]">
                                <ShieldCheck className="h-3.5 w-3.5 text-[#B83808]" />
                                <span>Login {counterLabel} Terproteksi</span>
                            </div>
                        )}

                        <div className="mb-5">
                            <h2 className="text-xl font-bold tracking-tight text-[#141413]">
                                {pendingCounterToken
                                    ? `Masuk ke ${counterLabel}`
                                    : loginMode === 'admin'
                                      ? 'Masuk Administrator'
                                      : `Masuk Petugas ${counterLabel}`}
                            </h2>
                            <p className="mt-1 text-xs leading-relaxed text-[#615F59]">
                                {pendingCounterToken
                                    ? `Masukkan akun petugas ${counterLabel.toLowerCase()} terkait atau Admin untuk membuka tautan ini.`
                                    : loginMode === 'admin'
                                      ? `Kelola pengaturan sistem, identitas, jumlah ${counterLabel.toLowerCase()}, dan tautan petugas.`
                                      : `Masuk untuk langsung membuka halaman pemanggilan ${counterLabel.toLowerCase()} Anda.`}
                            </p>
                        </div>

                        {error && (
                            <div className="mb-4 rounded-md border border-[#E5C5C1] bg-[#FDF4F3] px-3.5 py-2.5 text-xs font-medium text-[#9A2E1B]">
                                {error}
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-4">
                            {!pendingCounterToken && loginMode === 'counter' && (
                                <div>
                                    <label
                                        htmlFor="login-counter"
                                        className="block text-xs font-medium text-[#4C4A45]"
                                    >
                                        {counterLabel}
                                    </label>
                                    <select
                                        id="login-counter"
                                        value={selectedCounter}
                                        onChange={(e) => setSelectedCounter(e.target.value)}
                                        className="mt-1.5 w-full rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
                                    >
                                        <option value="">Otomatis sesuai akun</option>
                                        {counterOptions.map((c) => (
                                            <option key={c.number} value={c.number}>
                                                {c.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <div>
                                <label
                                    htmlFor="login-username"
                                    className="block text-xs font-medium text-[#4C4A45]"
                                >
                                    Username
                                </label>
                                <input
                                    id="login-username"
                                    type="text"
                                    required
                                    autoFocus
                                    autoComplete="username"
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    placeholder="Masukkan username"
                                    className="mt-1.5 w-full rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141413] placeholder:text-[#595751] focus:border-[#141413] focus:bg-white focus:outline-none"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="login-password"
                                    className="block text-xs font-medium text-[#4C4A45]"
                                >
                                    Password
                                </label>
                                <input
                                    id="login-password"
                                    type="password"
                                    required
                                    autoComplete="current-password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Masukkan password"
                                    className="mt-1.5 w-full rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141413] placeholder:text-[#595751] focus:border-[#141413] focus:bg-white focus:outline-none"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={submitting}
                                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#B83808] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#962C05] disabled:opacity-50 cursor-pointer"
                            >
                                <Lock className="h-4 w-4" />
                                <span>{submitting ? 'Memverifikasi...' : 'Masuk'}</span>
                            </button>
                        </form>
                    </div>

                    {/* Public Display & Kiosk Quick Links */}
                    <div className="flex items-center justify-between gap-2 border-t border-[#ECEAE2] bg-[#FAF9F6] px-6 py-3.5 text-xs">
                        <span className="text-[#615F59]">Akses layar publik:</span>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => onNavigate('/display')}
                                className="inline-flex items-center gap-1 rounded border border-[#D4D1C8] bg-white px-2.5 py-1.5 font-medium text-[#141413] hover:border-[#141413] cursor-pointer"
                            >
                                <Monitor className="h-3.5 w-3.5 text-[#615F59]" />
                                <span>Display TV</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => onNavigate('/ambil-nomor')}
                                className="inline-flex items-center gap-1 rounded border border-[#D4D1C8] bg-white px-2.5 py-1.5 font-medium text-[#141413] hover:border-[#141413] cursor-pointer"
                            >
                                <Ticket className="h-3.5 w-3.5 text-[#615F59]" />
                                <span>Ambil Nomor</span>
                            </button>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
