import { useState, useEffect, useCallback } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Home, Wallet, FileText, Plus, User, LogOut, Wifi, WifiOff, Download } from 'lucide-react';
import { logoutUser, syncOfflineTransactions } from '../services/api';
import { getPendingTransactions } from '../services/offlineDb';

export default function Layout({ user, onLogout, onOpenTxModal, onSynced, showToast, refreshKey, children }) {
  const navigate = useNavigate();
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);
  const [profileOpen, setProfileOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);

  const checkQueueAndSync = useCallback(async () => {
    const list = await getPendingTransactions();
    setPendingCount(list.length);

    if (navigator.onLine && list.length > 0) {
      const synced = await syncOfflineTransactions();
      if (synced > 0) {
        setPendingCount(0);
        showToast?.(`${synced} transaksi offline berhasil disinkronkan!`);
        onSynced?.();
      }
    }
  }, [onSynced, showToast]);

  useEffect(() => {
    checkQueueAndSync();
  }, [refreshKey, checkQueueAndSync]);

  useEffect(() => {
    const goOnline = () => {
      setIsOnline(true);
      checkQueueAndSync();
    };
    const goOffline = () => setIsOnline(false);
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };

    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, [checkQueueAndSync]);

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const handleLogout = () => {
    logoutUser();
    onLogout();
    navigate('/login');
  };

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: Home },
    { to: '/wallets', label: 'Wallet', icon: Wallet },
    { to: '/categories', label: 'Kategori', icon: FileText },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F2F7F9]">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 md:px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-xl font-bold tracking-tight text-slate-900">
            Where’s<span className="text-[#2B6777]">MyMoney?</span>
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Tombol Install PWA jika tersedia */}
          {installPrompt && (
            <button
              type="button"
              onClick={handleInstallClick}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#2B6777] text-[#2B6777] hover:bg-[#2B6777]/10 text-xs font-semibold transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Install App</span>
            </button>
          )}

          {/* Status Koneksi PWA */}
          <span
            className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium ${
              isOnline
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-amber-50 text-amber-700 border border-amber-200'
            }`}
          >
            {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            {isOnline ? 'Online' : `Offline${pendingCount > 0 ? ` (${pendingCount} antrean)` : ''}`}
          </span>

          {/* Tombol Utama Catat Transaksi */}
          <button
            type="button"
            onClick={onOpenTxModal}
            className="inline-flex items-center gap-2 bg-[#2B6777] hover:bg-[#1E4D59] text-white text-sm font-semibold px-4 md:px-6 py-2 rounded-full transition shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Catat Transaksi</span>
          </button>

          {/* Menu Profil & Logout */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setProfileOpen(!profileOpen)}
              aria-label="Menu Pengguna"
              className="w-10 h-10 rounded-full bg-[#2B6777]/15 text-[#2B6777] hover:bg-[#2B6777]/25 flex items-center justify-center transition cursor-pointer"
            >
              <User className="w-5 h-5" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl border border-slate-200 shadow-lg py-2 z-40">
                <div className="px-4 py-2 border-b border-slate-100">
                  <p className="text-sm font-semibold text-slate-800 truncate">{user?.name || 'Pengguna'}</p>
                  <p className="text-xs text-slate-500 truncate">{user?.email || ''}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Keluar (Logout)</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Body Wrapper */}
      <div className="flex flex-1">
        <aside className="hidden md:flex md:w-60 md:flex-col bg-white border-r border-slate-200 p-4 gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition ${
                    isActive
                      ? 'bg-[#2B6777]/15 text-[#2B6777] font-semibold'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`
                }
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </aside>

        <main className="flex-1 p-4 md:p-6 pb-24 md:pb-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigasi Utama Mobile"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 flex justify-around py-2"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 px-4 py-1 rounded-lg text-xs font-medium ${
                  isActive ? 'text-[#2B6777] font-semibold' : 'text-slate-500'
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}