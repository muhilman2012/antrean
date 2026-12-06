const SYNC_CHANNEL_NAME = 'sistem-antrian-sync';

let broadcastChannel = null;
if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
    broadcastChannel = new BroadcastChannel(SYNC_CHANNEL_NAME);
}

export function notifyTabs(type = 'state-changed') {
    if (broadcastChannel) {
        broadcastChannel.postMessage({ type, at: Date.now() });
    }
}

export function subscribeTabSync(callback) {
    if (!broadcastChannel) return () => {};
    const handler = (event) => callback(event.data);
    broadcastChannel.addEventListener('message', handler);
    return () => broadcastChannel.removeEventListener('message', handler);
}

function getCookie(name) {
    if (typeof document === 'undefined') return null;
    const match = document.cookie
        .split('; ')
        .find((row) => row.startsWith(`${name}=`));
    if (!match) return null;
    return decodeURIComponent(match.split('=').slice(1).join('='));
}

function getCsrfHeaders() {
    const xsrf = getCookie('XSRF-TOKEN');
    if (xsrf) {
        return { 'X-XSRF-TOKEN': xsrf };
    }
    const meta =
        typeof document !== 'undefined'
            ? document.querySelector('meta[name="csrf-token"]')?.getAttribute('content')
            : null;
    return meta ? { 'X-CSRF-TOKEN': meta } : {};
}

async function request(url, options = {}) {
    const isFormData = options.body instanceof FormData;
    const method = (options.method || 'GET').toUpperCase();
    const needsCsrf = !['GET', 'HEAD', 'OPTIONS'].includes(method);

    const headers = {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
        ...(needsCsrf ? getCsrfHeaders() : {}),
        ...(options.headers || {}),
    };

    const response = await fetch(url, {
        credentials: 'same-origin',
        ...options,
        headers,
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        const message =
            data?.message ||
            Object.values(data?.errors || {})?.[0]?.[0] ||
            `Terjadi kesalahan (${response.status})`;
        const error = new Error(message);
        error.status = response.status;
        error.data = data;
        throw error;
    }

    return data;
}

export const authApi = {
    me: () => request('/api/auth/me'),

    login: (payload) =>
        request('/api/auth/login', {
            method: 'POST',
            body: JSON.stringify(payload),
        }).then((res) => {
            notifyTabs('auth-changed');
            return res;
        }),

    logout: () =>
        request('/api/auth/logout', {
            method: 'POST',
        }).then((res) => {
            notifyTabs('auth-changed');
            return res;
        }),

    updateAdminProfile: (payload) =>
        request('/api/auth/admin-profile', {
            method: 'PUT',
            body: JSON.stringify(payload),
        }).then((res) => {
            notifyTabs('auth-changed');
            return res;
        }),
};

export const queueApi = {
    getPublicState: () => request('/api/public/state'),
    getState: () => request('/api/state'),

    getCounterByToken: (token) =>
        request(`/api/counters/${encodeURIComponent(token)}`),

    issuePublicTicket: (payload = {}) =>
        request('/api/public/tickets', {
            method: 'POST',
            body: JSON.stringify(payload),
        }).then((res) => {
            notifyTabs('ticket-issued');
            return res;
        }),

    issueTicket: (payload = {}) =>
        request('/api/tickets', {
            method: 'POST',
            body: JSON.stringify(payload),
        }).then((res) => {
            notifyTabs('ticket-issued');
            return res;
        }),

    callNextByToken: (token, { autoIssue = false } = {}) =>
        request(`/api/counters/${encodeURIComponent(token)}/call-next`, {
            method: 'POST',
            body: JSON.stringify({ auto_issue: autoIssue }),
        }).then((res) => {
            notifyTabs('ticket-called');
            return res;
        }),

    callTicketByToken: (token, ticketId) =>
        request(`/api/counters/${encodeURIComponent(token)}/tickets/${ticketId}/call`, {
            method: 'POST',
        }).then((res) => {
            notifyTabs('ticket-called');
            return res;
        }),

    recallTicketByToken: (token, ticketId) =>
        request(`/api/counters/${encodeURIComponent(token)}/tickets/${ticketId}/recall`, {
            method: 'POST',
        }).then((res) => {
            notifyTabs('ticket-recalled');
            return res;
        }),

    serveTicketByToken: (token, ticketId) =>
        request(`/api/counters/${encodeURIComponent(token)}/tickets/${ticketId}/serve`, {
            method: 'POST',
        }).then((res) => {
            notifyTabs('ticket-served');
            return res;
        }),

    skipTicketByToken: (token, ticketId) =>
        request(`/api/counters/${encodeURIComponent(token)}/tickets/${ticketId}/skip`, {
            method: 'POST',
        }).then((res) => {
            notifyTabs('ticket-skipped');
            return res;
        }),

    resetQueue: ({ seedDefault = false } = {}) =>
        request('/api/queue/reset', {
            method: 'POST',
            body: JSON.stringify({ seed_default: seedDefault }),
        }).then((res) => {
            notifyTabs('queue-reset');
            return res;
        }),

    updateSettings: (payload) =>
        request('/api/settings', {
            method: 'PUT',
            body: JSON.stringify(payload),
        }).then((res) => {
            notifyTabs('settings-updated');
            return res;
        }),

    uploadLogo: (file) => {
        const formData = new FormData();
        formData.append('logo', file);
        return request('/api/settings/logo', {
            method: 'POST',
            body: formData,
        }).then((res) => {
            notifyTabs('settings-updated');
            return res;
        });
    },

    deleteLogo: () =>
        request('/api/settings/logo', {
            method: 'DELETE',
        }).then((res) => {
            notifyTabs('settings-updated');
            return res;
        }),

    resetSettingsDefaults: () =>
        request('/api/settings/reset-defaults', {
            method: 'POST',
        }).then((res) => {
            notifyTabs('settings-updated');
            return res;
        }),
};

export const adminApi = {
    getAccess: () => request('/api/admin/access'),

    regenerateCounterToken: (number) =>
        request(`/api/admin/counters/${number}/regenerate-token`, {
            method: 'POST',
        }).then((res) => {
            notifyTabs('tokens-updated');
            return res;
        }),

    regenerateAllTokens: () =>
        request('/api/admin/counters/regenerate-all-tokens', {
            method: 'POST',
        }).then((res) => {
            notifyTabs('tokens-updated');
            return res;
        }),

    updateUser: (userId, payload) =>
        request(`/api/admin/users/${userId}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
        }),
};
