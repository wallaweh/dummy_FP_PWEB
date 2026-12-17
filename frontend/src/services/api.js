import {
  enqueueOfflineTransaction,
  getPendingTransactions,
  removePendingTransaction,
} from './offlineDb';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

const STORAGE_KEYS = {
  TOKEN: 'wmm_token',
  USER: 'wmm_user',
};

function getAuthHeaders(isJson = true) {
  const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
  const headers = {};
  if (isJson) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

// --- AUTH ---
export async function loginUser({ email, password }) {
  const res = await fetch(`${API_BASE_URL}/auth.php?action=login`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Login gagal');
  localStorage.setItem(STORAGE_KEYS.TOKEN, data.token);
  localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(data.user));
  return data;
}

export async function registerUser({ name, email, password }) {
  const res = await fetch(`${API_BASE_URL}/auth.php?action=register`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ name, email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Registrasi gagal');
  return data;
}

export function logoutUser() {
  localStorage.removeItem(STORAGE_KEYS.TOKEN);
  localStorage.removeItem(STORAGE_KEYS.USER);
}

export function getCurrentUser() {
  const raw = localStorage.getItem(STORAGE_KEYS.USER);
  return raw ? JSON.parse(raw) : null;
}

// --- WALLETS ---
export async function getWallets() {
  const res = await fetch(`${API_BASE_URL}/wallets.php`, { headers: getAuthHeaders() });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message);
  return json.data;
}

export async function saveWallet(payload, id = null) {
  const url = id ? `${API_BASE_URL}/wallets.php?id=${id}` : `${API_BASE_URL}/wallets.php`;
  const res = await fetch(url, {
    method: id ? 'PUT' : 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message);
  return json.data;
}

export async function deleteWallet(id) {
  const res = await fetch(`${API_BASE_URL}/wallets.php?id=${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message);
  return true;
}

// --- CATEGORIES ---
export async function getCategories(type = '') {
  const query = type ? `?type=${type}` : '';
  const res = await fetch(`${API_BASE_URL}/categories.php${query}`, { headers: getAuthHeaders() });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message);
  return json.data;
}

export async function saveCategory(payload, id = null) {
  const url = id ? `${API_BASE_URL}/categories.php?id=${id}` : `${API_BASE_URL}/categories.php`;
  const res = await fetch(url, {
    method: id ? 'PUT' : 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message);
  return json.data;
}

export async function deleteCategory(id) {
  const res = await fetch(`${API_BASE_URL}/categories.php?id=${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message);
  return true;
}

// --- TRANSACTIONS & OFFLINE SYNC ---
export async function getTransactions(filters = {}) {
  const params = new URLSearchParams();
  if (filters.wallet_id) params.append('wallet_id', filters.wallet_id);
  if (filters.start_date) params.append('start_date', filters.start_date);
  if (filters.end_date) params.append('end_date', filters.end_date);

  const res = await fetch(`${API_BASE_URL}/transactions.php?${params.toString()}`, {
    headers: getAuthHeaders(),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message);
  return { summary: json.summary, data: json.data };
}

export async function createTransaction(formData) {
  const clientSyncId = `sync-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  formData.append('client_sync_id', clientSyncId);

  // Jika sedang offline, simpan antrean ke IndexedDB
  if (!navigator.onLine) {
    const receiptFile = formData.get('receipt');
    const offlineItem = {
      client_sync_id: clientSyncId,
      wallet_id: Number(formData.get('wallet_id')),
      category_id: Number(formData.get('category_id')),
      type: formData.get('type'),
      amount: Number(formData.get('amount')),
      description: formData.get('description') || '',
      transaction_date: formData.get('transaction_date'),
      receipt: receiptFile && receiptFile.size > 0 ? receiptFile : null,
      created_at: new Date().toISOString(),
    };
    await enqueueOfflineTransaction(offlineItem);
    return offlineItem;
  }

  const res = await fetch(`${API_BASE_URL}/transactions.php`, {
    method: 'POST',
    headers: getAuthHeaders(false),
    body: formData,
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message);
  return json.data;
}

export async function syncOfflineTransactions() {
  if (!navigator.onLine) return 0;

  const pendingList = await getPendingTransactions();
  if (pendingList.length === 0) return 0;

  let syncedCount = 0;

  for (const item of pendingList) {
    try {
      const fd = new FormData();
      fd.append('wallet_id', item.wallet_id);
      fd.append('category_id', item.category_id);
      fd.append('type', item.type);
      fd.append('amount', item.amount);
      fd.append('description', item.description);
      fd.append('transaction_date', item.transaction_date);
      fd.append('client_sync_id', item.client_sync_id);
      if (item.receipt) {
        fd.append('receipt', item.receipt);
      }

      const res = await fetch(`${API_BASE_URL}/transactions.php`, {
        method: 'POST',
        headers: getAuthHeaders(false),
        body: fd,
      });
      if (!res.ok) continue;

      await removePendingTransaction(item.client_sync_id);
      syncedCount++;
    } catch {
    }
  }

  return syncedCount;
}

export async function updateTransaction(id, formData) {
  formData.append('_method', 'PUT');
  const res = await fetch(`${API_BASE_URL}/transactions.php?id=${id}`, {
    method: 'POST',
    headers: getAuthHeaders(false),
    body: formData,
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message);
  return json.data;
}

export async function deleteTransaction(id) {
  const res = await fetch(`${API_BASE_URL}/transactions.php?id=${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message);
  return true;
}
