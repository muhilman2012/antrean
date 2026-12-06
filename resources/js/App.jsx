import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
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

function resolveLocation(pathname) {
    const clean = (pathname || '/').replace(/\/+$/, '') || '/';
    if (clean === '/display') return { name: 'display', counterToken: null };
    if (clean === '/kiosk' || clean === '/ambil-nomor') {
        return { name: 'kiosk', counterToken: null };
    }
    if (clean === '/login') return { name: 'login', counterToken: null };
    if (clean === '/settings') return { name: 'settings', counterToken: null };

    const counterMatch = clean.match(/^\/(?:konter|counter)\/([^/]+)$/i);
    if (counterMatch) {
        return {
            name: 'counter',
            counterToken: decodeURIComponent(counterMatch[1]),
        };
    }

    return { name: 'operator', counterToken: null };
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

        if (location.name === 'login' && user) {
            if (user.is_admin) {
                navigate('/operator');
            } else if (user.counter_token) {
                navigate(`/konter/${user.counter_token}`);
            }
            return;
        }

        if (
            user &&
            !user.is_admin &&
            (location.name === 'operator' || location.name === 'settings')
        ) {
            if (user.counter_token) {
                navigate(`/konter/${user.counter_token}`);
            }
        }
    }, [authChecked, user, location.name, navigate]);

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
            else if (location.name === 'counter') suffix = activeCounterName || 'Konter';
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
                    : `/konter/${loggedInUser.counter_token}`),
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
        showToast('Anda telah keluar.', 'success');
        navigate('/login');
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
