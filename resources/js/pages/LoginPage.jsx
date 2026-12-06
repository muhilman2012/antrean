import React, { useState } from 'react';
import { Lock, Monitor, ShieldCheck, Ticket } from 'lucide-react';
import BrandMark from '../components/BrandMark';
import { authApi } from '../lib/api';

export default function LoginPage({
    identity,
    pendingCounterToken = null,
    onLoginSuccess,
    onNavigate,
}) {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSubmitting(true);

        try {
            const res = await authApi.login({
                username: username.trim(),
                password,
                remember: true,
                counter_token: pendingCounterToken || undefined,
            });
            onLoginSuccess(res.user, res.redirect_to);
        } catch (err) {
            setError(err.message || 'Gagal masuk. Periksa kembali kredensial Anda.');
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
                        <div className="mb-5">
                            <div className="inline-flex items-center gap-1.5 rounded border border-[#E6E4DC] bg-[#FAF9F6] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#4C4A45]">
                                <ShieldCheck className="h-3.5 w-3.5 text-[#B83808]" />
                                <span>
                                    {pendingCounterToken
                                        ? 'Verifikasi Petugas Konter'
                                        : 'Login Admin & Petugas Konter'}
                                </span>
                            </div>
                            <h2 className="mt-3 text-xl font-bold tracking-tight text-[#141413]">
                                Masuk ke Sistem Antrian
                            </h2>
                            <p className="mt-1 text-xs leading-relaxed text-[#615F59]">
                                {pendingCounterToken
                                    ? 'Tautan konter ini dilindungi autentikasi. Masuk menggunakan akun petugas konter terkait atau akun Admin.'
                                    : 'Masuk sebagai Admin untuk mengelola pengaturan & tautan konter, atau sebagai Petugas Konter untuk langsung menuju loket Anda.'}
                            </p>
                        </div>

                        {error && (
                            <div className="mb-4 rounded-md border border-[#E5C5C1] bg-[#FDF4F3] px-3.5 py-2.5 text-xs font-medium text-[#9A2E1B]">
                                {error}
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-4">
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
                                    placeholder="admin atau konter1"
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
                                onClick={() => onNavigate('/kiosk')}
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
