import { useState, useEffect } from 'react';
import { Plus, ArrowDownLeft, ArrowUpRight, Pencil, Trash2, X } from 'lucide-react';
import { getCategories, saveCategory, deleteCategory } from '../services/api';

export default function Categories({ refreshKey, onDataChanged, showToast }) {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [name, setName] = useState('');
  const [type, setType] = useState('expense');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadCategories() {
      setLoading(true);
      try {
        const data = await getCategories();
        if (active) setCategories(data);
      } catch (err) {
        showToast?.(err.message || 'Gagal memuat kategori');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadCategories();
    return () => {
      active = false;
    };
  }, [refreshKey, showToast]);

  const incomeCategories = categories.filter((c) => c.type === 'income');
  const expenseCategories = categories.filter((c) => c.type === 'expense');

  const openCreateModal = (defaultType = 'expense') => {
    setEditingCat(null);
    setName('');
    setType(defaultType);
    setFormOpen(true);
  };

  const openEditModal = (cat) => {
    setEditingCat(cat);
    setName(cat.name);
    setType(cat.type);
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    setSaving(true);
    try {
      await saveCategory(
        { name: name.trim(), type },
        editingCat ? editingCat.id : null
      );
      showToast?.(editingCat ? 'Kategori berhasil diperbarui' : 'Kategori baru berhasil ditambahkan');
      setFormOpen(false);
      onDataChanged();
    } catch (err) {
      showToast?.(err.message || 'Gagal menyimpan kategori');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteCategory(deleteTarget.id);
      showToast?.('Kategori berhasil dihapus');
      setDeleteTarget(null);
      onDataChanged();
    } catch (err) {
      showToast?.(err.message || 'Gagal menghapus kategori');
    }
  };

  const renderCategoryColumn = (title, items, colType) => {
    const isIncome = colType === 'income';
    return (
      <section className="bg-white rounded-2xl border-2 border-[#2B6777] p-5 flex flex-col">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <span
              className={`w-8 h-8 rounded-full flex items-center justify-center ${
                isIncome ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
              }`}
            >
              {isIncome ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
            </span>
            <h2 className="text-lg font-bold text-slate-900">{title}</h2>
          </div>

          <button
            type="button"
            onClick={() => openCreateModal(colType)}
            aria-label={`Tambah kategori ${title}`}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F2F7F9] hover:bg-[#2B6777] text-[#2B6777] hover:text-white text-xs font-semibold transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah</span>
          </button>
        </div>

        {loading ? (
          <p className="text-sm text-slate-500 py-6 text-center">Memuat...</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">Belum ada kategori {title.toLowerCase()}.</p>
        ) : (
          <ul className="divide-y divide-slate-100 mt-2">
            {items.map((cat) => (
              <li key={cat.id} className="py-3 flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-800">{cat.name}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(cat)}
                    aria-label={`Edit kategori ${cat.name}`}
                    className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(cat)}
                    aria-label={`Hapus kategori ${cat.name}`}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <div className="bg-white rounded-2xl border-2 border-[#2B6777] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Kelola Kategori</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Kelompokkan pos pemasukan dan pengeluaran agar laporan grafik lebih akurat.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreateModal('expense')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#2B6777] hover:bg-[#1E4D59] text-white text-sm font-semibold transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Kategori</span>
        </button>
      </div>

      {/* 2 Kolom Pemasukan & Pengeluaran */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {renderCategoryColumn('Pemasukan', incomeCategories, 'income')}
        {renderCategoryColumn('Pengeluaran', expenseCategories, 'expense')}
      </div>

      {/* Modal Tambah / Edit Kategori */}
      {formOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cat-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md bg-white rounded-2xl border-2 border-[#2B6777] overflow-hidden shadow-xl">
            <div className="bg-[#2B6777] text-white px-6 py-4 flex items-center justify-between">
              <h2 id="cat-modal-title" className="text-lg font-bold">
                {editingCat ? 'Edit Kategori' : 'Tambah Kategori Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup modal kategori"
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#F2F7F9] rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setType('expense')}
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
                  onClick={() => setType('income')}
                  className={`py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
                    type === 'income'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Pemasukan
                </button>
              </div>

              <div>
                <label htmlFor="cat-name" className="block text-sm font-medium text-slate-700 mb-1">
                  Nama Kategori
                </label>
                <input
                  id="cat-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Makan & Minum, Gaji, Transportasi"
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

      {/* Modal Konfirmasi Hapus Kategori */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="bg-white rounded-2xl border-2 border-[#2B6777] p-6 max-w-sm w-full">
            <h3 className="text-lg font-bold text-slate-900">Hapus Kategori?</h3>
            <p className="text-sm text-slate-600 mt-2">
              Kategori <strong>{deleteTarget.name}</strong> akan dihapus permanen.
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