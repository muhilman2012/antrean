import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';
import NavigationShell from './components/NavigationShell';
import LoginPage from './pages/LoginPage';
import DisplayPage from './pages/DisplayPage';
import KioskPage from './pages/KioskPage';
import { authApi, queueApi, subscribeTabSync } from './lib/api';

const OperatorPage = lazy(() => import('./pages/OperatorPage'));
const CounterDeskPage = lazy(() => import('./pages/CounterDeskPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

function readBootstrap() {
    if (typeof document === 'undefined') return null;
    const el = document.getElementById('app-bootstrap');
    if (!el || !el.textContent) return null;
    try {
        return JSON.parse(el.textContent);
    } catch {
        return null;
    }
}

const RESERVED_PATHS = new Set([
    '',
    'display',
    'kiosk',
    'ambil-nomor',
    'login',
    'settings',
    'operator',
    'api',
    'storage',
    'build',
    'audio',
    'up',
]);

function resolveLocation(pathname) {
    const clean = (pathname || '/').replace(/\/+$/, '') || '/';
    if (clean === '/display') return { name: 'display', counterSlug: null, counterToken: null };
    if (clean === '/kiosk' || clean === '/ambil-nomor') {
        return { name: 'kiosk', counterSlug: null, counterToken: null };
    }
    if (clean === '/login') return { name: 'login', counterSlug: null, counterToken: null };
    if (clean === '/settings') return { name: 'settings', counterSlug: null, counterToken: null };
    if (clean === '/operator' || clean === '/') {
        return { name: 'operator', counterSlug: null, counterToken: null };
    }

    const counterMatch = clean.match(/^\/([a-z0-9-]+)\/([^/]+)$/i);
    if (counterMatch && !RESERVED_PATHS.has(counterMatch[1].toLowerCase())) {
        return {
            name: 'counter',
            counterSlug: counterMatch[1].toLowerCase(),
            counterToken: decodeURIComponent(counterMatch[2]),
        };
    }

    return { name: 'operator', counterSlug: null, counterToken: null };
}

const initialBootstrap = readBootstrap();

export default function App() {
    const [location, setLocation] = useState(() =>
        resolveLocation(window.location.pathname),
    );
    const [user, setUser] = useState(() => initialBootstrap?.user || null);
    const [identity, setIdentity] = useState(() => initialBootstrap?.identity || null);
    const [authChecked, setAuthChecked] = useState(() => initialBootstrap !== null);

    const [state, setState] = useState(() => initialBootstrap?.public_state || null);
    const [isOnline, setIsOnline] = useState(true);
    const [toast, setToast] = useState(null);
    const [activeCounterName, setActiveCounterName] = useState(null);
    const [adminGateOpen, setAdminGateOpen] = useState(false);
    const [adminGateForm, setAdminGateForm] = useState({ username: '', password: '' });
    const [adminGateError, setAdminGateError] = useState('');
    const [adminGateSubmitting, setAdminGateSubmitting] = useState(false);

    const counterSlug =
        state?.settings?.counter_slug || identity?.counter_slug || 'konter';
    const counterLabel =
        state?.settings?.counter_label || identity?.counter_label || 'Konter';

    const isPublicStandalone =
        location.name === 'display' || location.name === 'kiosk';

    const showToast = useCallback((message, tone = 'success') => {
        setToast({ id: Date.now(), message, tone });
    }, []);

    useEffect(() => {
        if (!toast) return;
        const timer = setTimeout(() => setToast(null), 3200);
        return () => clearTimeout(timer);
    }, [toast]);

    const navigate = useCallback((path) => {
        if (window.location.pathname !== path) {
            window.history.pushState({}, '', path);
        }
        setLocation(resolveLocation(path));
    }, []);

    const fetchAuth = useCallback(async () => {
        try {
            const data = await authApi.me();
            setUser(data.user || null);
            setIdentity(data.identity || null);
        } catch {
            setUser(null);
        } finally {
            setAuthChecked(true);
        }
    }, []);

    const fetchState = useCallback(async () => {
        try {
            const data =
                !isPublicStandalone && user
                    ? await queueApi.getState()
                    : await queueApi.getPublicState();
            setState(data);
            setIsOnline(true);
        } catch (err) {
            if (err.status === 401) {
                setUser(null);
                try {
                    const pub = await queueApi.getPublicState();
                    setState(pub);
                    setIsOnline(true);
                    return;
                } catch {
                    // fall through
                }
            }
            setIsOnline(false);
        }
    }, [user, isPublicStandalone]);

    useEffect(() => {
        if (!initialBootstrap) {
            fetchAuth();
        }
    }, [fetchAuth]);

    useEffect(() => {
        if (!authChecked) return;

        // If authenticated on an admin/counter page, immediately upgrade from public bootstrap state
        if (!isPublicStandalone && user) {
            fetchState();
        }

        const interval = setInterval(fetchState, 2000);
        const unsubscribe = subscribeTabSync((msg) => {
            if (msg?.type === 'auth-changed') {
                fetchAuth();
            } else {
                fetchState();
            }
        });
        return () => {
            clearInterval(interval);
            unsubscribe();
        };
    }, [authChecked, isPublicStandalone, user, fetchState, fetchAuth]);

    useEffect(() => {
        const onPopState = () =>
            setLocation(resolveLocation(window.location.pathname));
        window.addEventListener('popstate', onPopState);
        return () => window.removeEventListener('popstate', onPopState);
    }, []);

    useEffect(() => {
        if (!authChecked) return;

        // Normalize counter URL slug when counter_label changes (e.g. /konter/uuid -> /loket/uuid)
        if (
            location.name === 'counter' &&
            location.counterToken &&
            location.counterSlug &&
            counterSlug &&
            location.counterSlug !== counterSlug
        ) {
            const canonical = `/${counterSlug}/${location.counterToken}`;
            window.history.replaceState({}, '', canonical);
            setLocation((prev) => ({ ...prev, counterSlug }));
            return;
        }

        if (location.name === 'login' && user) {
            if (user.is_admin) {
                navigate('/operator');
            } else if (user.counter_token) {
                navigate(`/${counterSlug}/${user.counter_token}`);
            }
            return;
        }

        if (user && !user.is_admin) {
            if (location.name === 'settings') {
                setAdminGateError('');
                setAdminGateForm({ username: '', password: '' });
                setAdminGateOpen(true);
                if (user.counter_token) {
                    navigate(`/${counterSlug}/${user.counter_token}`);
                }
            } else if (location.name === 'operator') {
                if (user.counter_token) {
                    navigate(`/${counterSlug}/${user.counter_token}`);
                }
            }
        }
    }, [authChecked, user, location.name, location.counterSlug, location.counterToken, counterSlug, navigate]);

    useEffect(() => {
        const metaSource = state?.settings || identity;
        if (!metaSource) return;

        const title = metaSource.app_title;
        if (title) {
            let suffix = 'Sistem Antrian';
            if (location.name === 'display') suffix = 'Display TV';
            else if (location.name === 'kiosk') suffix = 'Ambil Nomor Antrian';
            else if (location.name === 'settings') suffix = 'Pengaturan';
            else if (location.name === 'login') suffix = 'Masuk';
            else if (location.name === 'operator') suffix = 'Panel Admin';
            else if (location.name === 'counter') suffix = activeCounterName || counterLabel;
            document.title = `${title} — ${suffix}`;

            const appleTitle = document.getElementById('app-apple-title');
            if (appleTitle) appleTitle.setAttribute('content', title);
        }

        const iconUrl = metaSource.icon_url || '/default-icon.svg';
        const iconType = metaSource.icon_type || 'image/svg+xml';
        const shortcutUrl = metaSource.shortcut_icon_url || '/favicon-32x32.png';
        const appleIconUrl = metaSource.apple_touch_icon_url || '/apple-touch-icon.png';

        const faviconEl = document.getElementById('app-favicon');
        if (faviconEl) {
            if (faviconEl.getAttribute('href') !== iconUrl) {
                faviconEl.setAttribute('href', iconUrl);
            }
            if (faviconEl.getAttribute('type') !== iconType) {
                faviconEl.setAttribute('type', iconType);
            }
        }

        const shortcutEl = document.getElementById('app-shortcut-icon');
        if (shortcutEl && shortcutEl.getAttribute('href') !== shortcutUrl) {
            shortcutEl.setAttribute('href', shortcutUrl);
        }

        const appleEl = document.getElementById('app-apple-icon');
        if (appleEl && appleEl.getAttribute('href') !== appleIconUrl) {
            appleEl.setAttribute('href', appleIconUrl);
        }
    }, [state?.settings, identity, location.name, activeCounterName]);

    const handleLoginSuccess = (loggedInUser, redirectTo) => {
        setUser(loggedInUser);
        showToast(`Selamat datang, ${loggedInUser.name}.`, 'success');
        navigate(
            redirectTo ||
                (loggedInUser.is_admin
                    ? '/operator'
                    : `/${counterSlug}/${loggedInUser.counter_token}`),
        );
    };

    const handleLogout = async () => {
        try {
            await authApi.logout();
        } catch {
            // ignore
        }
        setUser(null);
        setActiveCounterName(null);
        setAdminGateOpen(false);
        showToast('Anda telah keluar.', 'success');
        navigate('/login');
    };

    const handleOpenAdminGate = () => {
        setAdminGateError('');
        setAdminGateForm({ username: '', password: '' });
        setAdminGateOpen(true);
    };

    const handleAdminGateSubmit = async (e) => {
        e.preventDefault();
        setAdminGateError('');
        setAdminGateSubmitting(true);
        try {
            const res = await authApi.login({
                username: adminGateForm.username.trim(),
                password: adminGateForm.password,
                remember: true,
                login_mode: 'admin',
            });
            setUser(res.user);
            setAdminGateOpen(false);
            showToast(`Akses Administrator diberikan (${res.user.name}).`, 'success');
            navigate('/settings');
        } catch (err) {
            setAdminGateError(
                err.message || 'Username atau password Administrator tidak sesuai.',
            );
        } finally {
            setAdminGateSubmitting(false);
        }
    };

    const fallbackView = (
        <div className="flex min-h-screen items-center justify-center bg-[#F5F4F0] text-[#141413]">
            <div className="rounded-lg border border-[#DEDBD3] bg-white px-6 py-4 text-xs font-medium text-[#595751]">
                Memuat halaman...
            </div>
        </div>
    );

    if (!authChecked) {
        return fallbackView;
    }

    if (location.name === 'display') {
        return (
            <Suspense fallback={fallbackView}>
                <DisplayPage state={state} />
            </Suspense>
        );
    }

    if (location.name === 'kiosk') {
        return (
            <Suspense fallback={fallbackView}>
                <KioskPage
                    state={state}
                    onStateChange={setState}
                    onToast={showToast}
                />
                {adminGateOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
                    <div className="w-full max-w-sm overflow-hidden rounded-xl border border-[#DEDBD3] bg-white">
                        <div className="flex items-center justify-between border-b border-[#ECEAE2] bg-[#FAF9F6] px-5 py-4">
                            <div className="flex items-center gap-2">
                                <ShieldCheck className="h-4 w-4 text-[#B83808]" />
                                <h2 className="text-sm font-bold text-[#141413]">
                                    Login Administrator Diperlukan
                                </h2>
                            </div>
                            <button
                                type="button"
                                onClick={() => setAdminGateOpen(false)}
                                aria-label="Tutup"
                                className="rounded p-1 text-[#595751] hover:bg-[#EAE7DF] hover:text-[#141413] cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={handleAdminGateSubmit} className="space-y-4 p-5">
                            <p className="text-xs leading-relaxed text-[#615F59]">
                                Halaman Pengaturan hanya dapat dibuka oleh Administrator.
                                Masukkan username dan password Admin untuk melanjutkan.
                            </p>

                            {adminGateError && (
                                <div className="rounded-md border border-[#E5C5C1] bg-[#FDF4F3] px-3 py-2 text-xs font-medium text-[#9A2E1B]">
                                    {adminGateError}
                                </div>
                            )}

                            <div>
                                <label
                                    htmlFor="admin-gate-username"
                                    className="block text-xs font-medium text-[#4C4A45]"
                                >
                                    Username
                                </label>
                                <input
                                    id="admin-gate-username"
                                    type="text"
                                    required
                                    autoFocus
                                    autoComplete="username"
                                    value={adminGateForm.username}
                                    onChange={(e) =>
                                        setAdminGateForm((p) => ({
                                            ...p,
                                            username: e.target.value,
                                        }))
                                    }
                                    placeholder="Masukkan username"
                                    className="mt-1 w-full rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-3 py-2 text-xs text-[#141413] placeholder:text-[#595751] focus:border-[#141413] focus:bg-white focus:outline-none"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="admin-gate-password"
                                    className="block text-xs font-medium text-[#4C4A45]"
                                >
                                    Password
                                </label>
                                <input
                                    id="admin-gate-password"
                                    type="password"
                                    required
                                    autoComplete="current-password"
                                    value={adminGateForm.password}
                                    onChange={(e) =>
                                        setAdminGateForm((p) => ({
                                            ...p,
                                            password: e.target.value,
                                        }))
                                    }
                                    placeholder="Masukkan password"
                                    className="mt-1 w-full rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-3 py-2 text-xs text-[#141413] placeholder:text-[#595751] focus:border-[#141413] focus:bg-white focus:outline-none"
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={() => setAdminGateOpen(false)}
                                    className="rounded-md border border-[#D4D1C8] bg-white px-3.5 py-2 text-xs font-medium text-[#141413] hover:border-[#141413] cursor-pointer"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={adminGateSubmitting}
                                    className="inline-flex items-center gap-1.5 rounded-md bg-[#B83808] px-4 py-2 text-xs font-semibold text-white hover:bg-[#962C05] disabled:opacity-50 cursor-pointer"
                                >
                                    <Lock className="h-3.5 w-3.5" />
                                    <span>
                                        {adminGateSubmitting ? 'Memverifikasi...' : 'Masuk Admin'}
                                    </span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {toast && (
                    <div className="no-print fixed right-4 bottom-4 z-50 max-w-sm">
                        <div
                            className={`rounded-md border px-4 py-3 text-xs font-medium shadow-sm ${
                                toast.tone === 'error'
                                    ? 'border-[#9A2E1B] bg-[#9A2E1B] text-white'
                                    : 'border-[#141413] bg-[#141413] text-[#F5F4F0]'
                            }`}
                        >
                            {toast.message}
                        </div>
                    </div>
                )}
            </Suspense>
        );
    }

    const isProtectedRoute = ['operator', 'settings', 'counter'].includes(location.name);
    if (location.name === 'login' || (isProtectedRoute && !user)) {
        return (
            <Suspense fallback={fallbackView}>
                <LoginPage
                    identity={state?.settings || identity}
                    pendingCounterToken={
                        location.name === 'counter' ? location.counterToken : null
                    }
                    onLoginSuccess={handleLoginSuccess}
                    onNavigate={navigate}
                />
            </Suspense>
        );
    }

    return (
        <div className="min-h-screen bg-[#F5F4F0] text-[#141413]">
            <NavigationShell
                activeRoute={location.name}
                activeCounterName={location.name === 'counter' ? activeCounterName : null}
                user={user}
                onNavigate={navigate}
                onLogout={handleLogout}
                onUserUpdated={setUser}
                onRequestAdminSettings={handleOpenAdminGate}
                onToast={showToast}
                settings={state?.settings || identity}
                isOnline={isOnline}
            />

            <Suspense fallback={fallbackView}>
                {location.name === 'operator' && user?.is_admin && (
                    <OperatorPage
                        state={state}
                        onStateChange={setState}
                        onNavigate={navigate}
                        onToast={showToast}
                    />
                )}

                {location.name === 'counter' && user && (
                    <CounterDeskPage
                        counterToken={location.counterToken}
                        user={user}
                        state={state}
                        onStateChange={setState}
                        onNavigate={navigate}
                        onToast={showToast}
                        onActiveCounterResolved={setActiveCounterName}
                    />
                )}

                {location.name === 'settings' && user?.is_admin && (
                    <SettingsPage
                        state={state}
                        onStateChange={setState}
                        onToast={showToast}
                        onAuthRefresh={fetchAuth}
                    />
                )}
            </Suspense>

            {adminGateOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
                    <div className="w-full max-w-sm overflow-hidden rounded-xl border border-[#DEDBD3] bg-white">
                        <div className="flex items-center justify-between border-b border-[#ECEAE2] bg-[#FAF9F6] px-5 py-4">
                            <div className="flex items-center gap-2">
                                <ShieldCheck className="h-4 w-4 text-[#B83808]" />
                                <h2 className="text-sm font-bold text-[#141413]">
                                    Login Administrator Diperlukan
                                </h2>
                            </div>
                            <button
                                type="button"
                                onClick={() => setAdminGateOpen(false)}
                                aria-label="Tutup"
                                className="rounded p-1 text-[#595751] hover:bg-[#EAE7DF] hover:text-[#141413] cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={handleAdminGateSubmit} className="space-y-4 p-5">
                            <p className="text-xs leading-relaxed text-[#615F59]">
                                Halaman Pengaturan hanya dapat dibuka oleh Administrator.
                                Masukkan username dan password Admin untuk melanjutkan.
                            </p>

                            {adminGateError && (
                                <div className="rounded-md border border-[#E5C5C1] bg-[#FDF4F3] px-3 py-2 text-xs font-medium text-[#9A2E1B]">
                                    {adminGateError}
                                </div>
                            )}

                            <div>
                                <label
                                    htmlFor="admin-gate-username"
                                    className="block text-xs font-medium text-[#4C4A45]"
                                >
                                    Username
                                </label>
                                <input
                                    id="admin-gate-username"
                                    type="text"
                                    required
                                    autoFocus
                                    autoComplete="username"
                                    value={adminGateForm.username}
                                    onChange={(e) =>
                                        setAdminGateForm((p) => ({
                                            ...p,
                                            username: e.target.value,
                                        }))
                                    }
                                    placeholder="Masukkan username"
                                    className="mt-1 w-full rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-3 py-2 text-xs text-[#141413] placeholder:text-[#595751] focus:border-[#141413] focus:bg-white focus:outline-none"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="admin-gate-password"
                                    className="block text-xs font-medium text-[#4C4A45]"
                                >
                                    Password
                                </label>
                                <input
                                    id="admin-gate-password"
                                    type="password"
                                    required
                                    autoComplete="current-password"
                                    value={adminGateForm.password}
                                    onChange={(e) =>
                                        setAdminGateForm((p) => ({
                                            ...p,
                                            password: e.target.value,
                                        }))
                                    }
                                    placeholder="Masukkan password"
                                    className="mt-1 w-full rounded-md border border-[#D4D1C8] bg-[#FAF9F6] px-3 py-2 text-xs text-[#141413] placeholder:text-[#595751] focus:border-[#141413] focus:bg-white focus:outline-none"
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={() => setAdminGateOpen(false)}
                                    className="rounded-md border border-[#D4D1C8] bg-white px-3.5 py-2 text-xs font-medium text-[#141413] hover:border-[#141413] cursor-pointer"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={adminGateSubmitting}
                                    className="inline-flex items-center gap-1.5 rounded-md bg-[#B83808] px-4 py-2 text-xs font-semibold text-white hover:bg-[#962C05] disabled:opacity-50 cursor-pointer"
                                >
                                    <Lock className="h-3.5 w-3.5" />
                                    <span>
                                        {adminGateSubmitting ? 'Memverifikasi...' : 'Masuk Admin'}
                                    </span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {toast && (
                <div className="fixed right-4 bottom-4 z-50 max-w-sm">
                    <div
                        className={`rounded-md border px-4 py-3 text-xs font-medium shadow-sm ${
                            toast.tone === 'error'
                                ? 'border-[#9A2E1B] bg-[#9A2E1B] text-white'
                                : 'border-[#141413] bg-[#141413] text-[#F5F4F0]'
                        }`}
                    >
                        {toast.message}
                    </div>
                </div>
            )}
        </div>
    );
}
