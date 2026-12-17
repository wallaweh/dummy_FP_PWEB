import { useState, useEffect } from 'react';
import { Plus, Landmark, Smartphone, Banknote, Pencil, Trash2, X } from 'lucide-react';
import { getWallets, saveWallet, deleteWallet } from '../services/api';

function formatRupiah(num) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 2,
  }).format(num || 0);
}

const WALLET_TYPES = {
  bank: { label: 'Bank', icon: Landmark, badgeClass: 'bg-sky-100 text-sky-800' },
  'e-wallet': { label: 'E-Wallet', icon: Smartphone, badgeClass: 'bg-teal-100 text-teal-800' },
  tunai: { label: 'Tunai', icon: Banknote, badgeClass: 'bg-amber-100 text-amber-800' },
};

export default function Wallets({ refreshKey, onDataChanged, showToast }) {
  const [wallets, setWallets] = useState([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState(null);
  const [name, setName] = useState('');
  const [type, setType] = useState('bank');
  const [balance, setBalance] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadWallets() {
      setLoading(true);
      try {
        const data = await getWallets();
        if (active) setWallets(data);
      } catch (err) {
        showToast?.(err.message || 'Gagal memuat daftar wallet');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadWallets();
    return () => {
      active = false;
    };
  }, [refreshKey, showToast]);

  const openCreateModal = () => {
    setEditingWallet(null);
    setName('');
    setType('bank');
    setBalance('');
    setFormOpen(true);
  };

  const openEditModal = (wallet) => {
    setEditingWallet(wallet);
    setName(wallet.name);
    setType(wallet.type);
    setBalance(String(wallet.balance));
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    setSaving(true);
    try {
      await saveWallet(
        {
          name: name.trim(),
          type,
          balance: Number(balance) || 0,
        },
        editingWallet ? editingWallet.id : null
      );
      showToast?.(editingWallet ? 'Wallet berhasil diperbarui' : 'Wallet baru berhasil ditambahkan');
      setFormOpen(false);
      onDataChanged();
    } catch (err) {
      showToast?.(err.message || 'Gagal menyimpan wallet');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteWallet(deleteTarget.id);
      showToast?.('Wallet berhasil dihapus');
      setDeleteTarget(null);
      onDataChanged();
    } catch (err) {
      showToast?.(err.message || 'Gagal menghapus wallet');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <div className="bg-white rounded-2xl border-2 border-[#2B6777] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Kelola Wallet</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Atur sumber dana seperti rekening bank, e-wallet, maupun uang tunai.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#2B6777] hover:bg-[#1E4D59] text-white text-sm font-semibold transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Wallet</span>
        </button>
      </div>

      {/* Grid Kartu Wallet */}
      {loading ? (
        <p className="text-sm text-slate-500 text-center py-8">Memuat daftar wallet...</p>
      ) : wallets.length === 0 ? (
        <div className="bg-white rounded-2xl border-2 border-[#2B6777] p-8 text-center">
          <p className="text-sm text-slate-600">
            Belum ada wallet. Klik <strong>+ Tambah Wallet</strong> untuk menambahkan sumber dana pertamamu.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {wallets.map((w) => {
            const meta = WALLET_TYPES[w.type] || WALLET_TYPES.tunai;
            const Icon = meta.icon;
            return (
              <div
                key={w.id}
                className="bg-white rounded-2xl border-2 border-[#2B6777] p-5 flex flex-col justify-between shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${meta.badgeClass}`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {meta.label}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(w)}
                        aria-label={`Edit ${w.name}`}
                        className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(w)}
                        aria-label={`Hapus ${w.name}`}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <h2 className="text-lg font-bold text-slate-900 mt-4">{w.name}</h2>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100">
                  <p className="text-xs font-medium text-slate-500">Saldo Saat Ini</p>
                  <p className="text-xl font-bold text-[#2B6777] mt-0.5">{formatRupiah(w.balance)}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Tambah / Edit Wallet */}
      {formOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wallet-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md bg-white rounded-2xl border-2 border-[#2B6777] overflow-hidden shadow-xl">
            <div className="bg-[#2B6777] text-white px-6 py-4 flex items-center justify-between">
              <h2 id="wallet-modal-title" className="text-lg font-bold">
                {editingWallet ? 'Edit Wallet' : 'Tambah Wallet Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup modal wallet"
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label htmlFor="wallet-name" className="block text-sm font-medium text-slate-700 mb-1">
                  Nama Wallet
                </label>
                <input
                  id="wallet-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Bank BCA, GoPay, Dompet Saku"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-[#2B6777]"
                />
              </div>

              <div>
                <label htmlFor="wallet-type" className="block text-sm font-medium text-slate-700 mb-1">
                  Tipe Sumber Dana
                </label>
                <select
                  id="wallet-type"
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#2B6777]"
                >
                  <option value="bank">Bank</option>
                  <option value="e-wallet">E-Wallet</option>
                  <option value="tunai">Tunai</option>
                </select>
              </div>

              <div>
                <label htmlFor="wallet-balance" className="block text-sm font-medium text-slate-700 mb-1">
                  {editingWallet ? 'Saldo Terkini (Rp)' : 'Saldo Awal (Rp)'}
                </label>
                <input
                  id="wallet-balance"
                  type="number"
                  step="any"
                  required
                  value={balance}
                  onChange={(e) => setBalance(e.target.value)}
                  placeholder="500000"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-[#2B6777]"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-5 py-2.5 rounded-full border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 rounded-full bg-[#2B6777] hover:bg-[#1E4D59] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Wallet */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="bg-white rounded-2xl border-2 border-[#2B6777] p-6 max-w-sm w-full">
            <h3 className="text-lg font-bold text-slate-900">Hapus Wallet?</h3>
            <p className="text-sm text-slate-600 mt-2">
              Wallet <strong>{deleteTarget.name}</strong> akan dihapus dari daftar sumber danamu.
            </p>
            <div className="flex justify-end gap-3 mt-5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-full border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}