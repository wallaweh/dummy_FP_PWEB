import {
  enqueueOfflineTransaction,
  getPendingTransactions,
  removePendingTransaction,
} from './offlineDb';

const USE_MOCK = false;
const API_BASE_URL = 'http://localhost:8000/api';

const STORAGE_KEYS = {
  TOKEN: 'wmm_token',
  USER: 'wmm_user',
  WALLETS: 'wmm_mock_wallets',
  CATEGORIES: 'wmm_mock_categories',
  TRANSACTIONS: 'wmm_mock_transactions',
};

const defaultWallets = [
  { id: 1, name: 'Bank BCA', type: 'bank', balance: 1250000 },
  { id: 2, name: 'GoPay', type: 'e-wallet', balance: 250000 },
  { id: 3, name: 'Tunai', type: 'tunai', balance: 150000 },
];

const defaultCategories = [
  { id: 1, name: 'Gaji / Uang Saku', type: 'income' },
  { id: 2, name: 'Bonus', type: 'income' },
  { id: 3, name: 'Makan & Minum', type: 'expense' },
  { id: 4, name: 'Transportasi', type: 'expense' },
  { id: 5, name: 'Kebutuhan Kos', type: 'expense' },
];

const defaultTransactions = [
  {
    id: 1,
    wallet_id: 1,
    wallet_name: 'Bank BCA',
    category_id: 1,
    category_name: 'Gaji / Uang Saku',
    type: 'income',
    amount: 1500000,
    description: 'Uang bulanan Desember',
    transaction_date: '2026-12-01',
    receipt_path: null,
  },
  {
    id: 2,
    wallet_id: 1,
    wallet_name: 'Bank BCA',
    category_id: 3,
    category_name: 'Makan & Minum',
    type: 'expense',
    amount: 30000,
    description: 'Ayam geprek & es teh',
    transaction_date: '2026-12-07',
    receipt_path: null,
  },
  {
    id: 3,
    wallet_id: 2,
    wallet_name: 'GoPay',
    category_id: 4,
    category_name: 'Transportasi',
    type: 'expense',
    amount: 20000,
    description: 'GrabBike ke kampus',
    transaction_date: '2026-12-07',
    receipt_path: null,
  },
];

function initMockStorage() {
  if (!localStorage.getItem(STORAGE_KEYS.WALLETS)) {
    localStorage.setItem(STORAGE_KEYS.WALLETS, JSON.stringify(defaultWallets));
  }
  if (!localStorage.getItem(STORAGE_KEYS.CATEGORIES)) {
    localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(defaultCategories));
  }
  if (!localStorage.getItem(STORAGE_KEYS.TRANSACTIONS)) {
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(defaultTransactions));
  }
}

function getAuthHeaders(isJson = true) {
  const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
  const headers = {};
  if (isJson) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

// --- AUTH ---
export async function loginUser({ email, password }) {
  if (USE_MOCK) {
    initMockStorage();
    const user = { id: 1, name: email.split('@')[0], email };
    const token = 'mock-token-' + Date.now();
    localStorage.setItem(STORAGE_KEYS.TOKEN, token);
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
    return { status: 'success', token, user };
  }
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
  if (USE_MOCK) {
    return { status: 'success', message: 'Registrasi berhasil', data: { id: 1, name, email } };
  }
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
  if (USE_MOCK) {
    initMockStorage();
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.WALLETS));
  }
  const res = await fetch(`${API_BASE_URL}/wallets.php`, { headers: getAuthHeaders() });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message);
  return json.data;
}

export async function saveWallet(payload, id = null) {
  if (USE_MOCK) {
    const list = await getWallets();
    if (id) {
      const updated = list.map((w) => (w.id === id ? { ...w, ...payload, balance: Number(payload.balance) } : w));
      localStorage.setItem(STORAGE_KEYS.WALLETS, JSON.stringify(updated));
      return updated.find((w) => w.id === id);
    }
    const created = { id: Date.now(), ...payload, balance: Number(payload.balance) };
    localStorage.setItem(STORAGE_KEYS.WALLETS, JSON.stringify([...list, created]));
    return created;
  }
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
  if (USE_MOCK) {
    const list = await getWallets();
    localStorage.setItem(STORAGE_KEYS.WALLETS, JSON.stringify(list.filter((w) => w.id !== id)));
    return true;
  }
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
  if (USE_MOCK) {
    initMockStorage();
    const list = JSON.parse(localStorage.getItem(STORAGE_KEYS.CATEGORIES));
    return type ? list.filter((c) => c.type === type) : list;
  }
  const query = type ? `?type=${type}` : '';
  const res = await fetch(`${API_BASE_URL}/categories.php${query}`, { headers: getAuthHeaders() });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message);
  return json.data;
}

export async function saveCategory(payload, id = null) {
  if (USE_MOCK) {
    const list = await getCategories();
    if (id) {
      const updated = list.map((c) => (c.id === id ? { ...c, ...payload } : c));
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(updated));
      return updated.find((c) => c.id === id);
    }
    const created = { id: Date.now(), ...payload };
    localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify([...list, created]));
    return created;
  }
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
  if (USE_MOCK) {
    const list = await getCategories();
    localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(list.filter((c) => c.id !== id)));
    return true;
  }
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
  if (USE_MOCK) {
    initMockStorage();
    let list = JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSACTIONS));
    if (filters.wallet_id) list = list.filter((t) => t.wallet_id === Number(filters.wallet_id));
    if (filters.start_date) list = list.filter((t) => t.transaction_date >= filters.start_date);
    if (filters.end_date) list = list.filter((t) => t.transaction_date <= filters.end_date);

    const summary = list.reduce(
      (acc, item) => {
        if (item.type === 'income') acc.total_income += Number(item.amount);
        else acc.total_expense += Number(item.amount);
        return acc;
      },
      { total_income: 0, total_expense: 0 }
    );

    return { summary, data: list };
  }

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

    if (USE_MOCK) {
      const wallets = await getWallets();
      const categories = await getCategories();
      const txs = JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSACTIONS) || '[]');
      const wallet = wallets.find((w) => w.id === offlineItem.wallet_id);
      const category = categories.find((c) => c.id === offlineItem.category_id);
      const delta = offlineItem.type === 'income' ? offlineItem.amount : -offlineItem.amount;

      localStorage.setItem(
        STORAGE_KEYS.WALLETS,
        JSON.stringify(
          wallets.map((w) =>
            w.id === offlineItem.wallet_id ? { ...w, balance: Number(w.balance) + delta } : w
          )
        )
      );

      const newTx = {
        id: Date.now(),
        ...offlineItem,
        wallet_name: wallet ? wallet.name : 'Dompet',
        category_name: category ? category.name : 'Kategori',
        receipt_path: offlineItem.receipt ? URL.createObjectURL(offlineItem.receipt) : null,
        is_offline_pending: true,
      };
      localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify([newTx, ...txs]));
      return newTx;
    }

    return offlineItem;
  }

  if (USE_MOCK) {
    const wallets = await getWallets();
    const categories = await getCategories();
    const txs = JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSACTIONS));

    const walletId = Number(formData.get('wallet_id'));
    const categoryId = Number(formData.get('category_id'));
    const type = formData.get('type');
    const amount = Number(formData.get('amount'));
    const receiptFile = formData.get('receipt');

    const wallet = wallets.find((w) => w.id === walletId);
    const category = categories.find((c) => c.id === categoryId);
    const delta = type === 'income' ? amount : -amount;

    const updatedWallets = wallets.map((w) =>
      w.id === walletId ? { ...w, balance: Number(w.balance) + delta } : w
    );
    localStorage.setItem(STORAGE_KEYS.WALLETS, JSON.stringify(updatedWallets));

    const newTx = {
      id: Date.now(),
      wallet_id: walletId,
      wallet_name: wallet ? wallet.name : 'Dompet',
      category_id: categoryId,
      category_name: category ? category.name : 'Kategori',
      type,
      amount,
      description: formData.get('description') || '',
      transaction_date: formData.get('transaction_date'),
      receipt_path: receiptFile && receiptFile.size > 0 ? URL.createObjectURL(receiptFile) : null,
    };

    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify([newTx, ...txs]));
    return newTx;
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
      if (!USE_MOCK) {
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
      }

      await removePendingTransaction(item.client_sync_id);
      syncedCount++;
    } catch {
      // Biarkan tetap di IndexedDB untuk dicoba lagi saat koneksi stabil
    }
  }

  if (USE_MOCK && syncedCount > 0) {
    const txs = JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSACTIONS) || '[]');
    localStorage.setItem(
      STORAGE_KEYS.TRANSACTIONS,
      JSON.stringify(txs.map((t) => ({ ...t, is_offline_pending: false })))
    );
  }

  return syncedCount;
}

export async function updateTransaction(id, formData) {
  if (USE_MOCK) {
    const wallets = await getWallets();
    const categories = await getCategories();
    const txs = JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSACTIONS));
    const oldTx = txs.find((t) => t.id === id);

    const walletId = Number(formData.get('wallet_id'));
    const categoryId = Number(formData.get('category_id'));
    const type = formData.get('type');
    const amount = Number(formData.get('amount'));
    const receiptFile = formData.get('receipt');

    let updatedWallets = [...wallets];
    if (oldTx) {
      const revertOld = oldTx.type === 'income' ? -Number(oldTx.amount) : Number(oldTx.amount);
      updatedWallets = updatedWallets.map((w) =>
        w.id === oldTx.wallet_id ? { ...w, balance: Number(w.balance) + revertOld } : w
      );
    }
    const applyNew = type === 'income' ? amount : -amount;
    updatedWallets = updatedWallets.map((w) =>
      w.id === walletId ? { ...w, balance: Number(w.balance) + applyNew } : w
    );
    localStorage.setItem(STORAGE_KEYS.WALLETS, JSON.stringify(updatedWallets));

    const wallet = updatedWallets.find((w) => w.id === walletId);
    const category = categories.find((c) => c.id === categoryId);
    const newReceipt =
      receiptFile && receiptFile.size > 0
        ? URL.createObjectURL(receiptFile)
        : oldTx?.receipt_path || null;

    const updatedTxs = txs.map((t) =>
      t.id === id
        ? {
            ...t,
            wallet_id: walletId,
            wallet_name: wallet ? wallet.name : 'Dompet',
            category_id: categoryId,
            category_name: category ? category.name : 'Kategori',
            type,
            amount,
            description: formData.get('description') || '',
            transaction_date: formData.get('transaction_date'),
            receipt_path: newReceipt,
          }
        : t
    );

    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(updatedTxs));
    return updatedTxs.find((t) => t.id === id);
  }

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
  if (USE_MOCK) {
    const wallets = await getWallets();
    const txs = JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSACTIONS));
    const target = txs.find((t) => t.id === id);

    if (target) {
      const reverseDelta = target.type === 'income' ? -Number(target.amount) : Number(target.amount);
      const updatedWallets = wallets.map((w) =>
        w.id === target.wallet_id ? { ...w, balance: Number(w.balance) + reverseDelta } : w
      );
      localStorage.setItem(STORAGE_KEYS.WALLETS, JSON.stringify(updatedWallets));
    }

    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(txs.filter((t) => t.id !== id)));
    return true;
  }

  const res = await fetch(`${API_BASE_URL}/transactions.php?id=${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message);
  return true;
}