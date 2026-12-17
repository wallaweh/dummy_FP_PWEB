import { useState, useEffect, useMemo } from 'react';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
} from 'chart.js';
import { Doughnut, Bar } from 'react-chartjs-2';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Image as ImageIcon,
  Pencil,
  Trash2,
  RotateCcw,
  X,
} from 'lucide-react';
import { getWallets, getTransactions, deleteTransaction } from '../services/api';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement);

function formatRupiah(num) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 2,
  }).format(num || 0);
}

export default function Dashboard({ refreshKey, onDataChanged, onEditTx, showToast }) {
  const [wallets, setWallets] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState({ total_income: 0, total_expense: 0 });
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    wallet_id: '',
    start_date: '',
    end_date: '',
  });

  const [receiptModalUrl, setReceiptModalUrl] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      setLoading(true);
      try {
        const [wData, txRes] = await Promise.all([getWallets(), getTransactions(filters)]);
        if (!active) return;
        setWallets(wData);
        setTransactions(txRes.data);
        setSummary(txRes.summary);
      } catch (err) {
        showToast?.(err.message || 'Gagal memuat data dashboard');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDashboard();
    return () => {
      active = false;
    };
  }, [filters, refreshKey, showToast]);

  // Hitung Total Saldo (semua dompet atau dompet terfilter)
  const totalBalance = useMemo(() => {
    if (filters.wallet_id) {
      const selected = wallets.find((w) => w.id === Number(filters.wallet_id));
      return selected ? Number(selected.balance) : 0;
    }
    return wallets.reduce((sum, w) => sum + Number(w.balance), 0);
  }, [wallets, filters.wallet_id]);

  // Data Doughnut Chart: Pengeluaran per Kategori
  const expenseChartData = useMemo(() => {
    const map = {};
    transactions
      .filter((t) => t.type === 'expense')
      .forEach((t) => {
        map[t.category_name] = (map[t.category_name] || 0) + Number(t.amount);
      });

    const labels = Object.keys(map);
    const values = Object.values(map);

    return {
      labels,
      datasets: [
        {
          data: values,
          backgroundColor: ['#2B6777', '#52AB98', '#E07A5F', '#F2CC8F', '#3D405B', '#81B29A'],
          borderWidth: 2,
          borderColor: '#FFFFFF',
        },
      ],
    };
  }, [transactions]);

  // Data Bar Chart: Arus Kas Harian (Pemasukan vs Pengeluaran)
  const cashflowChartData = useMemo(() => {
    const dateMap = {};
    [...transactions]
      .sort((a, b) => a.transaction_date.localeCompare(b.transaction_date))
      .forEach((t) => {
        if (!dateMap[t.transaction_date]) {
          dateMap[t.transaction_date] = { income: 0, expense: 0 };
        }
        dateMap[t.transaction_date][t.type] += Number(t.amount);
      });

    const dates = Object.keys(dateMap);
    return {
      labels: dates.map((d) => d.slice(5).replace('-', '/')), // Format MM/DD ringkas
      datasets: [
        {
          label: 'Pemasukan',
          data: dates.map((d) => dateMap[d].income),
          backgroundColor: '#10B981',
          borderRadius: 6,
        },
        {
          label: 'Pengeluaran',
          data: dates.map((d) => dateMap[d].expense),
          backgroundColor: '#2B6777',
          borderRadius: 6,
        },
      ],
    };
  }, [transactions]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteTransaction(deleteTarget.id);
      showToast?.('Transaksi dihapus & saldo dikembalikan');
      setDeleteTarget(null);
      onDataChanged();
    } catch (err) {
      showToast?.(err.message || 'Gagal menghapus transaksi');
    }
  };

  return (
    <div className="space-y-6">
      {/* Baris Filter Dompet & Tanggal */}
      <section
        aria-label="Filter Transaksi"
        className="bg-white rounded-2xl border-2 border-[#2B6777] p-4 flex flex-wrap items-end gap-3"
      >
        <div className="flex-1 min-w-[180px]">
          <label htmlFor="filter-wallet" className="block text-xs font-semibold text-slate-600 mb-1">
            Dompet
          </label>
          <select
            id="filter-wallet"
            value={filters.wallet_id}
            onChange={(e) => setFilters({ ...filters, wallet_id: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#2B6777]"
          >
            <option value="">Semua Dompet</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 min-w-[150px]">
          <label htmlFor="filter-start" className="block text-xs font-semibold text-slate-600 mb-1">
            Dari Tanggal
          </label>
          <input
            id="filter-start"
            type="date"
            value={filters.start_date}
            onChange={(e) => setFilters({ ...filters, start_date: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#2B6777]"
          />
        </div>

        <div className="flex-1 min-w-[150px]">
          <label htmlFor="filter-end" className="block text-xs font-semibold text-slate-600 mb-1">
            Sampai Tanggal
          </label>
          <input
            id="filter-end"
            type="date"
            value={filters.end_date}
            onChange={(e) => setFilters({ ...filters, end_date: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#2B6777]"
          />
        </div>

        {(filters.wallet_id || filters.start_date || filters.end_date) && (
          <button
            type="button"
            onClick={() => setFilters({ wallet_id: '', start_date: '', end_date: '' })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset</span>
          </button>
        )}
      </section>

      {/* 3 Kartu Ringkasan Saldo */}
      <section
        aria-label="Ringkasan Keuangan"
        className="bg-white rounded-2xl border-2 border-[#2B6777] p-4 md:p-5 grid grid-cols-1 md:grid-cols-3 gap-4"
      >
        <div className="rounded-xl bg-[#F2F7F9] border border-[#2B6777]/30 p-4">
          <p className="text-sm font-semibold text-slate-700">Total Saldo</p>
          <p className="text-xl md:text-2xl font-bold text-[#2B6777] mt-1">{formatRupiah(totalBalance)}</p>
        </div>

        <div className="rounded-xl bg-[#F2F7F9] border border-[#2B6777]/30 p-4">
          <p className="text-sm font-semibold text-slate-700">Pemasukan</p>
          <p className="text-xl md:text-2xl font-bold text-emerald-700 mt-1">
            {formatRupiah(summary.total_income)}
          </p>
        </div>

        <div className="rounded-xl bg-[#F2F7F9] border border-[#2B6777]/30 p-4">
          <p className="text-sm font-semibold text-slate-700">Pengeluaran</p>
          <p className="text-xl md:text-2xl font-bold text-rose-700 mt-1">
            {formatRupiah(summary.total_expense)}
          </p>
        </div>
      </section>

      {/* 2 Grafik: Pengeluaran & Arus Kas */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border-2 border-[#2B6777] p-5 flex flex-col">
          <h2 className="text-lg font-bold text-slate-900 text-center mb-4">Pengeluaran</h2>
          <div className="flex-1 flex items-center justify-center min-h-[230px]">
            {expenseChartData.labels.length > 0 ? (
              <div className="w-full max-w-[260px]">
                <Doughnut
                  data={expenseChartData}
                  options={{ plugins: { legend: { position: 'bottom' } } }}
                />
              </div>
            ) : (
              <p className="text-sm text-slate-500">Belum ada data pengeluaran pada periode ini.</p>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border-2 border-[#2B6777] p-5 flex flex-col">
          <h2 className="text-lg font-bold text-slate-900 text-center mb-4">Arus Kas</h2>
          <div className="flex-1 flex items-center justify-center min-h-[230px]">
            {cashflowChartData.labels.length > 0 ? (
              <Bar
                data={cashflowChartData}
                options={{
                  responsive: true,
                  plugins: { legend: { position: 'bottom' } },
                  scales: { y: { beginAtZero: true } },
                }}
              />
            ) : (
              <p className="text-sm text-slate-500">Belum ada data transaksi untuk ditampilkan.</p>
            )}
          </div>
        </div>
      </section>

      {/* Riwayat Transaksi */}
      <section className="bg-white rounded-2xl border-2 border-[#2B6777] p-5">
        <h2 className="text-xl font-bold text-slate-900 mb-4">Riwayat Transaksi</h2>

        {loading ? (
          <p className="text-sm text-slate-500 py-6 text-center">Memuat transaksi...</p>
        ) : transactions.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">
            Belum ada transaksi. Klik tombol <strong>+ Catat Transaksi</strong> di atas untuk mulai mencatat.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {transactions.map((tx) => {
              const isIncome = tx.type === 'income';
              return (
                <li key={tx.id} className="py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    {/* Ikon Panah Masuk/Keluar */}
                    <div
                      className={`w-10 h-10 rounded-full shrink-0 flex items-center justify-center ${
                        isIncome ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {isIncome ? (
                        <ArrowDownLeft className="w-5 h-5" />
                      ) : (
                        <ArrowUpRight className="w-5 h-5" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="text-base font-bold text-slate-900">
                        {isIncome ? '+' : '-'}
                        {formatRupiah(tx.amount)}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-600 mt-0.5">
                        <span>{tx.transaction_date}</span>
                        <span>•</span>
                        <span className="font-semibold text-[#2B6777]">{tx.category_name}</span>
                        <span>•</span>
                        <span>{tx.wallet_name}</span>
                        {tx.description && (
                          <>
                            <span>•</span>
                            <span className="italic truncate max-w-[200px]">{tx.description}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Aksi Struk, Edit & Hapus */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {tx.receipt_path && (
                      <button
                        type="button"
                        onClick={() => setReceiptModalUrl(tx.receipt_path)}
                        aria-label="Lihat foto struk"
                        title="Lihat Struk"
                        className="p-2 rounded-lg text-[#2B6777] hover:bg-[#2B6777]/10 transition cursor-pointer"
                      >
                        <ImageIcon className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onEditTx(tx)}
                      aria-label="Edit transaksi"
                      title="Edit"
                      className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(tx)}
                      aria-label="Hapus transaksi"
                      title="Hapus"
                      className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Modal Pratinjau Foto Struk */}
      {receiptModalUrl && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4"
          onClick={() => setReceiptModalUrl(null)}
        >
          <div
            className="bg-white rounded-2xl border-2 border-[#2B6777] p-4 max-w-md w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-slate-900">Foto Struk Transaksi</h3>
              <button
                type="button"
                onClick={() => setReceiptModalUrl(null)}
                aria-label="Tutup foto struk"
                className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={receiptModalUrl}
              alt="Bukti struk transaksi"
              className="w-full max-h-[70vh] object-contain rounded-xl bg-slate-100"
            />
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="bg-white rounded-2xl border-2 border-[#2B6777] p-6 max-w-sm w-full">
            <h3 className="text-lg font-bold text-slate-900">Hapus Transaksi?</h3>
            <p className="text-sm text-slate-600 mt-2">
              Transaksi senilai <strong>{formatRupiah(deleteTarget.amount)}</strong> akan dihapus dan saldo dompet{' '}
              <strong>{deleteTarget.wallet_name}</strong> akan dikembalikan otomatis.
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