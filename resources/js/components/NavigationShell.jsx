import React, { useEffect, useRef, useState } from 'react';
import {
    ChevronDown,
    ExternalLink,
    KeyRound,
    LayoutGrid,
    Lock,
    LogOut,
    Monitor,
    SlidersHorizontal,
    Ticket,
    X,
} from 'lucide-react';
import BrandMark from './BrandMark';
import { authApi } from '../lib/api';

export default function NavigationShell({
    activeRoute,
    activeCounterName,
    user,
    onNavigate,
    onLogout,
    onUserUpdated,
    onRequestAdminSettings,
    onToast,
    settings,
    isOnline,
}) {
    const isAdmin = Boolean(user?.is_admin);

    const [menuOpen, setMenuOpen] = useState(false);
    const [profileModalOpen, setProfileModalOpen] = useState(false);
    const [savingProfile, setSavingProfile] = useState(false);
    const [profileError, setProfileError] = useState('');
    const [profileForm, setProfileForm] = useState({
        name: '',
        username: '',
        current_password: '',
        new_password: '',
        new_password_confirmation: '',
    });

    const menuRef = useRef(null);

    useEffect(() => {
        if (!menuOpen) return;
        const onClickOutside = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) {
                setMenuOpen(false);
            }
        };
        const onKeyDown = (e) => {
            if (e.key === 'Escape') setMenuOpen(false);
        };
        document.addEventListener('mousedown', onClickOutside);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onClickOutside);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [menuOpen]);

    useEffect(() => {
        if (!profileModalOpen) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') setProfileModalOpen(false);
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [profileModalOpen]);

    const openProfileModal = () => {
        setMenuOpen(false);
        setProfileError('');
        setProfileForm({
            name: user?.name || 'Administrator',
            username: user?.username || 'admin',
            current_password: '',
            new_password: '',
            new_password_confirmation: '',
        });
        setProfileModalOpen(true);
    };

    const handleSaveAdminProfile = async (e) => {
        e.preventDefault();
        setProfileError('');

        if (
            profileForm.new_password &&
            profileForm.new_password !== profileForm.new_password_confirmation
        ) {
            setProfileError('Konfirmasi password baru tidak cocok.');
            return;
        }

        setSavingProfile(true);
        try {
            const payload = {
                name: profileForm.name.trim(),
                username: profileForm.username.trim(),
                current_password: profileForm.current_password || undefined,
                new_password: profileForm.new_password || undefined,
                new_password_confirmation:
                    profileForm.new_password_confirmation || undefined,
            };
            const res = await authApi.updateAdminProfile(payload);
            if (res.user) {
                onUserUpdated?.(res.user);
            }
            setProfileModalOpen(false);
            onToast?.(res.message || 'Profil & password Admin diperbarui.', 'success');
        } catch (err) {
            setProfileError(err.message || 'Gagal memperbarui akun Administrator.');
        } finally {
            setSavingProfile(false);
        }
    };

    const counterLabel = settings?.counter_label || 'Konter';
    const counterSlug = settings?.counter_slug || 'konter';

    const navItems = isAdmin
        ? [
              { key: 'operator', label: counterLabel, path: '/operator', icon: LayoutGrid },
              { key: 'settings', label: 'Pengaturan', path: '/settings', icon: SlidersHorizontal },
          ]
        : user?.counter_token
          ? [
                {
                    key: 'counter',
                    label: user.counter_name || `${counterLabel} Saya`,
                    path: `/${counterSlug}/${user.counter_token}`,
                    icon: LayoutGrid,
                },
                {
                    key: 'settings-locked',
                    label: 'Pengaturan',
                    path: '/settings',
                    icon: SlidersHorizontal,
                    locked: true,
                },
            ]
          : [];

    return (
        <>
            <header className="sticky top-0 z-30 border-b border-[#DEDBD3] bg-[#F5F4F0]/95 backdrop-blur-xs">
                <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
                    <div className="flex min-w-0 items-center gap-3">
                        <BrandMark
                            logoUrl={settings?.logo_url}
                            title={settings?.app_title}
                            size="sm"
                        />
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <h1 className="truncate text-[15px] font-semibold tracking-tight text-[#141413]">
                                    {settings?.app_title || 'Pelayanan Terpadu'}
                                </h1>
                                {activeCounterName && (
                                    <span className="rounded bg-[#B83808] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                                        {activeCounterName}
                                    </span>
                                )}
                                <span
                                    title={isOnline ? 'Sinkronisasi aktif' : 'Menghubungkan ulang'}
                                    className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider ${
                                        isOnline
                                            ? 'border-[#C8DFD8] bg-[#EDF7F4] text-[#0F5C52]'
                                            : 'border-[#E6C7C2] bg-[#FDF1EF] text-[#9A2E1B]'
                                    }`}
                                >
                                    <span
                                        className={`h-1.5 w-1.5 rounded-full ${
                                            isOnline ? 'bg-[#0F766E]' : 'bg-[#B91C1C]'
                                        }`}
                                    />
                                    {isOnline ? 'Live' : 'Offline'}
                                </span>
                            </div>
                            <p className="truncate text-xs text-[#615F59]">
                                {settings?.app_subtitle || 'Sistem Pemanggilan Antrian Bergilir'}
                            </p>
                        </div>
                    </div>

                    {navItems.length > 0 && (
                        <nav
                            aria-label="Navigasi Panel"
                            className="flex items-center gap-1 rounded-md border border-[#DEDBD3] bg-[#EAE8E1] p-1"
                        >
                            {navItems.map(({ key, label, path, icon: Icon, locked }) => {
                                const active =
                                    activeRoute === key ||
                                    (isAdmin && key === 'operator' && activeRoute === 'counter');
                                return (
                                    <button
                                        key={key}
                                        type="button"
                                        onClick={() =>
                                            locked
                                                ? onRequestAdminSettings?.()
                                                : onNavigate(path)
                                        }
                                        className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                                            active
                                                ? 'bg-[#141413] text-[#F5F4F0]'
                                                : 'text-[#4C4A45] hover:bg-white/70 hover:text-[#141413]'
                                        }`}
                                    >
                                        <Icon className="h-3.5 w-3.5" />
                                        <span>{label}</span>
                                        {locked && (
                                            <Lock className="h-3 w-3 text-[#595751]" />
                                        )}
                                    </button>
                                );
                            })}
                        </nav>
                    )}

                    <div className="flex items-center gap-2">
                        {isAdmin && (
                            <div className="hidden items-center gap-1.5 lg:flex">
                                <a
                                    href="/display"
                                    target="_blank"
                                    rel="noreferrer"
                                    title="Buka layar publik Display TV di tab baru"
                                    className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D1C8] bg-white px-2.5 py-1.5 text-xs font-medium text-[#141413] transition-colors hover:border-[#141413]"
                                >
                                    <Monitor className="h-3.5 w-3.5 text-[#615F59]" />
                                    <span>Display TV</span>
                                    <ExternalLink className="h-3 w-3 text-[#595751]" />
                                </a>
                                <a
                                    href="/ambil-nomor"
                                    target="_blank"
                                    rel="noreferrer"
                                    title="Buka halaman publik Ambil Nomor (Kios) di tab baru"
                                    className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D1C8] bg-white px-2.5 py-1.5 text-xs font-medium text-[#141413] transition-colors hover:border-[#141413]"
                                >
                                    <Ticket className="h-3.5 w-3.5 text-[#615F59]" />
                                    <span>Ambil Nomor</span>
                                    <ExternalLink className="h-3 w-3 text-[#595751]" />
                                </a>
                            </div>
                        )}

                        {user && isAdmin && (
                            <div
                                ref={menuRef}
                                className="relative border-l border-[#DEDBD3] pl-2.5"
                            >
                                <button
                                    type="button"
                                    aria-expanded={menuOpen}
                                    aria-haspopup="menu"
                                    onClick={() => setMenuOpen((v) => !v)}
                                    className="inline-flex items-center gap-2 rounded-md border border-[#D4D1C8] bg-white px-3 py-1.5 text-left transition-colors hover:border-[#141413] cursor-pointer"
                                >
                                    <div>
                                        <p className="text-xs font-semibold leading-none text-[#141413]">
                                            {user.name}
                                        </p>
                                        <p className="tabular-code mt-0.5 text-[10px] text-[#595751]">
                                            @{user.username} • Admin
                                        </p>
                                    </div>
                                    <ChevronDown
                                        className={`h-3.5 w-3.5 text-[#595751] transition-transform ${
                                            menuOpen ? 'rotate-180' : ''
                                        }`}
                                    />
                                </button>

                                {menuOpen && (
                                    <div
                                        role="menu"
                                        className="absolute right-0 mt-1.5 w-60 overflow-hidden rounded-lg border border-[#DEDBD3] bg-white shadow-md"
                                    >
                                        <div className="border-b border-[#EFECE6] bg-[#FAF9F6] px-3.5 py-2.5">
                                            <p className="text-xs font-semibold text-[#141413]">
                                                {user.name}
                                            </p>
                                            <p className="tabular-code text-[11px] text-[#595751]">
                                                @{user.username}
                                            </p>
                                        </div>

                                        <div className="p-1.5">
                                            <button
                                                type="button"
                                                role="menuitem"
                                                onClick={openProfileModal}
                                                className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-xs font-medium text-[#141413] transition-colors hover:bg-[#F5F4F0] cursor-pointer"
                                            >
                                                <KeyRound className="h-3.5 w-3.5 text-[#B83808]" />
                                                <span>Ubah Password & Profil Admin</span>
                                            </button>
                                        </div>

                                        <div className="border-t border-[#EFECE6] p-1.5">
                                            <button
                                                type="button"
                                                role="menuitem"
                                                onClick={() => {
                                                    setMenuOpen(false);
                                                    onLogout();
                                                }}
                                                className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-xs font-medium text-[#9A2E1B] transition-colors hover:bg-[#FDF4F3] cursor-pointer"
                                            >
                                                <LogOut className="h-3.5 w-3.5" />
                                                <span>Keluar</span>
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {user && !isAdmin && (
                            <div className="flex items-center gap-2 border-l border-[#DEDBD3] pl-2.5">
                                <div className="hidden text-right sm:block">
                                    <p className="text-xs font-semibold leading-none text-[#141413]">
                                        {user.name}
                                    </p>
                                    <p className="tabular-code mt-0.5 text-[10px] text-[#595751]">
                                        @{user.username} • Petugas
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={onLogout}
                                    className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D1C8] bg-white px-3 py-1.5 text-xs font-medium text-[#141413] transition-colors hover:border-[#9A2E1B] hover:bg-[#FDF4F3] hover:text-[#9A2E1B] cursor-pointer"
                                >
                                    <LogOut className="h-3.5 w-3.5" />
                                    <span>Keluar</span>
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            {/* Admin Change Password & Profile Modal */}
            {profileModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
                    <div className="w-full max-w-md overflow-hidden rounded-xl border border-[#DEDBD3] bg-white">
                        <div className="flex items-center justify-between border-b border-[#ECEAE2] bg-[#FAF9F6] px-5 py-4">
                            <div className="flex items-center gap-2">
                                <KeyRound className="h-4 w-4 text-[#B83808]" />
                                <h2 className="text-sm font-bold text-[#141413]">
                                    Ubah Password & Profil Admin
                                </h2>
                            </div>
                            <button
                                type="button"
                                onClick={() => setProfileModalOpen(false)}
                                aria-label="Tutup"
                                className="rounded p-1 text-[#595751] hover:bg-[#EAE7DF] hover:text-[#141413] cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSaveAdminProfile} className="space-y-4 p-5">
                            {profileError && (
                                <div className="rounded-md border border-[#E5C5C1] bg-[#FDF4F3] px-3 py-2 text-xs font-medium text-[#9A2E1B]">
                                    {profileError}
                                </div>
                            )}

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label
                                        htmlFor="admin-modal-username"
                                        className="block text-xs font-medium text-[#4C4A45]"
                                    >
                                        Username Admin
                                    </label>
                                    <input
                                        id="admin-modal-username"
                                        type="text"
                                        required
                                        minLength={3}
                                        maxLength={60}
                                        value={profileForm.username}
                                        onChange={(e) =>
                                            setProfileForm((p) => ({
                                                ...p,
                                                username: e.target.value,
                                            }))
                                        }
                                        className="tabular-code mt-1 w-full rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-3 py-2 text-xs text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label
                                        htmlFor="admin-modal-name"
                                        className="block text-xs font-medium text-[#4C4A45]"
                                    >
                                        Nama Tampilan
                                    </label>
                                    <input
                                        id="admin-modal-name"
                                        type="text"
                                        required
                                        maxLength={100}
                                        value={profileForm.name}
                                        onChange={(e) =>
                                            setProfileForm((p) => ({
                                                ...p,
                                                name: e.target.value,
                                            }))
                                        }
                                        className="mt-1 w-full rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-3 py-2 text-xs text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
                                    />
                                </div>
                            </div>

                            <div className="border-t border-[#EFECE6] pt-3">
                                <label
                                    htmlFor="admin-modal-current-pw"
                                    className="block text-xs font-medium text-[#4C4A45]"
                                >
                                    Password Saat Ini{' '}
                                    <span className="text-[#595751]">
                                        (wajib jika ubah username/password)
                                    </span>
                                </label>
                                <input
                                    id="admin-modal-current-pw"
                                    type="password"
                                    autoComplete="current-password"
                                    value={profileForm.current_password}
                                    onChange={(e) =>
                                        setProfileForm((p) => ({
                                            ...p,
                                            current_password: e.target.value,
                                        }))
                                    }
                                    placeholder="Masukkan password saat ini"
                                    className="mt-1 w-full rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-3 py-2 text-xs text-[#141413] placeholder:text-[#595751] focus:border-[#141413] focus:bg-white focus:outline-none"
                                />
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label
                                        htmlFor="admin-modal-new-pw"
                                        className="block text-xs font-medium text-[#4C4A45]"
                                    >
                                        Password Baru
                                    </label>
                                    <input
                                        id="admin-modal-new-pw"
                                        type="password"
                                        autoComplete="new-password"
                                        minLength={6}
                                        value={profileForm.new_password}
                                        onChange={(e) =>
                                            setProfileForm((p) => ({
                                                ...p,
                                                new_password: e.target.value,
                                            }))
                                        }
                                        placeholder="Min. 6 karakter"
                                        className="mt-1 w-full rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-3 py-2 text-xs text-[#141413] placeholder:text-[#595751] focus:border-[#141413] focus:bg-white focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label
                                        htmlFor="admin-modal-confirm-pw"
                                        className="block text-xs font-medium text-[#4C4A45]"
                                    >
                                        Konfirmasi Password Baru
                                    </label>
                                    <input
                                        id="admin-modal-confirm-pw"
                                        type="password"
                                        autoComplete="new-password"
                                        minLength={6}
                                        value={profileForm.new_password_confirmation}
                                        onChange={(e) =>
                                            setProfileForm((p) => ({
                                                ...p,
                                                new_password_confirmation: e.target.value,
                                            }))
                                        }
                                        placeholder="Ulangi password baru"
                                        className="mt-1 w-full rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-3 py-2 text-xs text-[#141413] placeholder:text-[#595751] focus:border-[#141413] focus:bg-white focus:outline-none"
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setProfileModalOpen(false)}
                                    className="rounded-md border border-[#D4D1C8] bg-white px-3.5 py-2 text-xs font-medium text-[#141413] hover:border-[#141413] cursor-pointer"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={savingProfile}
                                    className="rounded-md bg-[#B83808] px-4 py-2 text-xs font-semibold text-white hover:bg-[#962C05] disabled:opacity-50 cursor-pointer"
                                >
                                    {savingProfile ? 'Menyimpan...' : 'Simpan Perubahan'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}
