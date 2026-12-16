// Production API client for SILAFAS Kampus backend.

const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/, '');

function extractErrorMessage(data) {
  if (data?.errors && typeof data.errors === 'object') {
    const firstField = Object.values(data.errors).find((msgs) => Array.isArray(msgs) && msgs.length > 0);
    if (firstField?.[0]) return firstField[0];
  }
  return data?.message || 'Layanan kampus sedang tidak tersedia. Silakan coba lagi.';
}

async function request(endpoint, options = {}) {
  const token = localStorage.getItem('silafas_token');

  const headers = {
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  if (options.body && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const url = `${API_BASE_URL}${endpoint}`;

  try {
    const res = await fetch(url, {
      ...options,
      headers,
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      if (res.status === 401 && endpoint !== '/api/auth/login') {
        localStorage.removeItem('silafas_token');
        localStorage.removeItem('silafas_user');
      }
      const error = new Error(extractErrorMessage(data));
      error.status = res.status;
      error.data = data;
      throw error;
    }

    if (!data) throw new Error('Respons layanan kampus tidak valid. Silakan coba lagi.');

    return data;
  } catch (err) {
    if (err.name === 'TypeError') {
      throw new Error('Tidak dapat terhubung ke server SILAFAS. Mohon tunggu sebentar lalu coba lagi.');
    }
    throw err;
  }
}

export const api = {
  warmUp: () => {
    if (!API_BASE_URL) return;
    fetch(`${API_BASE_URL}/up`, { method: 'GET', mode: 'cors' }).catch(() => {});
  },

  getPublicStats: () =>
    request('/api/public/stats', {
      method: 'GET',
    }),

  // Auth & Profile
  login: (credentials) =>
    request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    }),

  register: (payload) =>
    request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getCurrentUser: () =>
    request('/api/user', {
      method: 'GET',
    }),

  updateProfile: (payload) =>
    request('/api/user/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  updatePassword: (payload) =>
    request('/api/user/password', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Student Reports (both facility and complaint)
  getMyReports: () =>
    request('/api/reports/my-reports', {
      method: 'GET',
    }),

  createReport: (formData) =>
    request('/api/reports', {
      method: 'POST',
      body: formData,
    }),

  updateReport: (id, payload) =>
    request(`/api/reports/${id}`, {
      method: payload instanceof FormData ? 'POST' : 'PATCH',
      body: payload instanceof FormData ? payload : JSON.stringify(payload),
    }),

  updateComplaint: (id, changes) =>
    request(`/api/reports/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(changes),
    }),

  cancelComplaint: (id) => request(`/api/reports/${id}`, { method: 'DELETE' }),
  cancelReport: (id) => request(`/api/reports/${id}`, { method: 'DELETE' }),

  submitReportFeedback: (id, payload) =>
    request(`/api/reports/${id}/feedback`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getReportComments: (id) =>
    request(`/api/reports/${id}/comments`, {
      method: 'GET',
    }),

  addReportComment: (id, message) =>
    request(`/api/reports/${id}/comments`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  // Admin Reports
  getAllReports: (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.status) params.append('status', filters.status);
    if (filters.gedung) params.append('gedung', filters.gedung);
    const queryString = params.toString() ? `?${params.toString()}` : '';
    return request(`/api/admin/reports${queryString}`, {
      method: 'GET',
    });
  },

  updateReportStatus: (id, changes) =>
    request(`/api/admin/reports/${id}/status`, {
      method: changes instanceof FormData ? 'POST' : 'PATCH',
      body: changes instanceof FormData ? changes : JSON.stringify(changes),
    }),

  deleteAdminReport: (id) =>
    request(`/api/admin/reports/${id}`, {
      method: 'DELETE',
    }),

  bulkUpdateAdminReportsStatus: (ids, status) =>
    request('/api/admin/reports/bulk-status', {
      method: 'POST',
      body: JSON.stringify({ ids, status }),
    }),

  bulkDeleteAdminReports: (ids) =>
    request('/api/admin/reports/bulk-delete', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    }),

  // Admin Users
  getAdminUsers: (search = '') => {
    const queryString = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    return request(`/api/admin/users${queryString}`, {
      method: 'GET',
    });
  },

  createAdminUser: (payload) =>
    request('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAdminUserRole: (id, role) =>
    request(`/api/admin/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),

  resetAdminUserPassword: (id, password) =>
    request(`/api/admin/users/${id}/password`, {
      method: 'PATCH',
      body: JSON.stringify({ password }),
    }),

  deleteAdminUser: (id) =>
    request(`/api/admin/users/${id}`, {
      method: 'DELETE',
    }),
};
