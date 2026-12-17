import { useState, useEffect } from 'react';
import { X, Upload, Image as ImageIcon } from 'lucide-react';
import { getWallets, getCategories, createTransaction, updateTransaction } from '../services/api';

export default function TransactionModal({ isOpen, onClose, onSuccess, initialData = null, showToast }) {
  const [wallets, setWallets] = useState([]);
  const [categories, setCategories] = useState([]);

  const [type, setType] = useState('expense');
  const [walletId, setWalletId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [amount, setAmount] = useState('');
  const [transactionDate, setTransactionDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [description, setDescription] = useState('');
  const [receiptFile, setReceiptFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    async function loadMasterData() {
      try {
        const [wList, cList] = await Promise.all([getWallets(), getCategories()]);
        setWallets(wList);
        setCategories(cList);

        if (initialData) {
          setType(initialData.type);
          setWalletId(String(initialData.wallet_id));
          setCategoryId(String(initialData.category_id));
          setAmount(String(initialData.amount));
          setTransactionDate(initialData.transaction_date);
          setDescription(initialData.description || '');
          setReceiptFile(null);
          setPreviewUrl(initialData.receipt_path || null);
        } else {
          setType('expense');
          setWalletId(wList[0] ? String(wList[0].id) : '');
          const firstExpense = cList.find((c) => c.type === 'expense');
          setCategoryId(firstExpense ? String(firstExpense.id) : '');
          setAmount('');
          setTransactionDate(new Date().toISOString().split('T')[0]);
          setDescription('');
          setReceiptFile(null);
          setPreviewUrl(null);
        }
        setError('');
      } catch (err) {
        setError(err.message || 'Gagal memuat data dompet/kategori');
      }
    }

    loadMasterData();
  }, [isOpen, initialData]);

  const filteredCategories = categories.filter((c) => c.type === type);

  const handleTypeChange = (newType) => {
    setType(newType);
    const matching = categories.filter((c) => c.type === newType);
    setCategoryId(matching[0] ? String(matching[0].id) : '');
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Format foto struk harus JPG, PNG, atau WEBP');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Ukuran foto struk maksimal 2MB');
      return;
    }

    setError('');
    setReceiptFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!walletId || !categoryId || Number(amount) <= 0) {
      setError('Dompet, kategori, dan nominal (> 0) wajib diisi');
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('wallet_id', walletId);
      formData.append('category_id', categoryId);
      formData.append('type', type);
      formData.append('amount', amount);
      formData.append('transaction_date', transactionDate);
      formData.append('description', description);
      if (receiptFile) {
        formData.append('receipt', receiptFile);
      }

      if (initialData) {
        await updateTransaction(initialData.id, formData);
        showToast?.('Transaksi berhasil diperbarui');
      } else {
        await createTransaction(formData);
        showToast?.('Transaksi dicatat & saldo dompet diperbarui');
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(err.message || 'Gagal menyimpan transaksi');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
    >
      <div className="w-full max-w-lg bg-white rounded-2xl border-2 border-[#2B6777] shadow-xl overflow-hidden">
        {/* Header Modal */}
        <div className="bg-[#2B6777] text-white px-6 py-4 flex items-center justify-between">
          <h2 id="tx-modal-title" className="text-lg font-bold">
            {initialData ? 'Edit Transaksi' : 'Catat Transaksi Baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="p-1 rounded-lg hover:bg-white/15 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          {/* Toggle Pengeluaran / Pemasukan */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-[#F2F7F9] rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={`py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
                type === 'expense'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={`py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
                type === 'income'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pemasukan
            </button>
          </div>

          {/* Dompet & Kategori */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tx-wallet" className="block text-sm font-medium text-slate-700 mb-1">
                Dompet
              </label>
              <select
                id="tx-wallet"
                required
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#2B6777]"
              >
                <option value="" disabled>Pilih dompet</option>
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="tx-category" className="block text-sm font-medium text-slate-700 mb-1">
                Kategori
              </label>
              <select
                id="tx-category"
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#2B6777]"
              >
                <option value="" disabled>Pilih kategori</option>
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Nominal & Tanggal */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tx-amount" className="block text-sm font-medium text-slate-700 mb-1">
                Nominal (Rp)
              </label>
              <input
                id="tx-amount"
                type="number"
                min="1"
                step="any"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="25000"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-[#2B6777]"
              />
            </div>

            <div>
              <label htmlFor="tx-date" className="block text-sm font-medium text-slate-700 mb-1">
                Tanggal
              </label>
              <input
                id="tx-date"
                type="date"
                required
                value={transactionDate}
                onChange={(e) => setTransactionDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-[#2B6777]"
              />
            </div>
          </div>

          {/* Catatan */}
          <div>
            <label htmlFor="tx-desc" className="block text-sm font-medium text-slate-700 mb-1">
              Catatan (Opsional)
            </label>
            <input
              id="tx-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: Makan siang di kantin"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-[#2B6777]"
            />
          </div>

          {/* Upload Foto Struk */}
          <div>
            <label htmlFor="tx-receipt" className="block text-sm font-medium text-slate-700 mb-1">
              Foto Struk (Opsional • JPG/PNG/WEBP maks. 2MB)
            </label>
            <div className="flex items-center gap-4 p-3 rounded-xl border border-dashed border-[#2B6777] bg-[#F2F7F9]">
              <label
                htmlFor="tx-receipt"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Upload className="w-4 h-4 text-[#2B6777]" />
                <span>{previewUrl ? 'Ganti Foto' : 'Pilih Foto'}</span>
                <input
                  id="tx-receipt"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Pratinjau foto struk"
                  className="h-14 w-14 object-cover rounded-lg border border-slate-300 bg-white"
                />
              ) : (
                <span className="text-xs text-slate-500 flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4" />
                  Belum ada struk dilampirkan
                </span>
              )}
            </div>
          </div>

          {/* Tombol Aksi */}
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-full border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 rounded-full bg-[#2B6777] hover:bg-[#1E4D59] text-white text-sm font-semibold transition disabled:opacity-60 cursor-pointer"
            >
              {loading ? 'Menyimpan...' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}