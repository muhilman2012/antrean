import React from 'react';
import {
    ExternalLink,
    LayoutGrid,
    LogOut,
    Monitor,
    SlidersHorizontal,
    Ticket,
} from 'lucide-react';
import BrandMark from './BrandMark';

export default function NavigationShell({
    activeRoute,
    activeCounterName,
    user,
    onNavigate,
    onLogout,
    settings,
    isOnline,
}) {
    const isAdmin = Boolean(user?.is_admin);

    const navItems = isAdmin
        ? [
              { key: 'operator', label: 'Konter', path: '/operator', icon: LayoutGrid },
              { key: 'settings', label: 'Pengaturan', path: '/settings', icon: SlidersHorizontal },
          ]
        : user?.counter_token
          ? [
                {
                    key: 'counter',
                    label: user.counter_name || 'Konter Saya',
                    path: `/konter/${user.counter_token}`,
                    icon: LayoutGrid,
                },
            ]
          : [];

    return (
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
                        {navItems.map(({ key, label, path, icon: Icon }) => {
                            const active =
                                activeRoute === key ||
                                (isAdmin && key === 'operator' && activeRoute === 'counter');
                            return (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => onNavigate(path)}
                                    className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                                        active
                                            ? 'bg-[#141413] text-[#F5F4F0]'
                                            : 'text-[#4C4A45] hover:bg-white/70 hover:text-[#141413]'
                                    }`}
                                >
                                    <Icon className="h-3.5 w-3.5" />
                                    <span>{label}</span>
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
                                href="/kiosk"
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

                    {user && (
                        <div className="flex items-center gap-2 border-l border-[#DEDBD3] pl-2.5">
                            <div className="hidden text-right sm:block">
                                <p className="text-xs font-semibold leading-none text-[#141413]">
                                    {user.name}
                                </p>
                                <p className="tabular-code mt-0.5 text-[10px] text-[#615F59]">
                                    @{user.username} • {isAdmin ? 'Admin' : 'Petugas'}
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
    );
}
