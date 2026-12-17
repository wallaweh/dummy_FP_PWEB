import { useState, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { getCurrentUser } from './services/api';
import Layout from './components/Layout';
import TransactionModal from './components/TransactionModal';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Wallets from './pages/Wallets';
import Categories from './pages/Categories';

export default function App() {
  const [user, setUser] = useState(() => getCurrentUser());
  const [toast, setToast] = useState('');
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  }, []);

  const triggerRefresh = useCallback(() => {
    setRefreshKey((prev) => prev + 1);
  }, []);

  const openCreateModal = () => {
    setEditingTx(null);
    setTxModalOpen(true);
  };

  const openEditModal = (tx) => {
    setEditingTx(tx);
    setTxModalOpen(true);
  };

  return (
    <BrowserRouter>
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-6 z-50 bg-[#2B6777] text-white px-4 py-3 rounded-xl shadow-lg text-sm font-medium">
          {toast}
        </div>
      )}

      <TransactionModal
        isOpen={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        onSuccess={triggerRefresh}
        initialData={editingTx}
        showToast={showToast}
      />

      <Routes>
        <Route
          path="/login"
          element={user ? <Navigate to="/dashboard" replace /> : <Login onLoginSuccess={setUser} />}
        />
        <Route
          path="/register"
          element={user ? <Navigate to="/dashboard" replace /> : <Register showToast={showToast} />}
        />

        <Route
          path="/dashboard"
          element={
            user ? (
              <Layout
                user={user}
                onLogout={() => setUser(null)}
                onOpenTxModal={openCreateModal}
                refreshKey={refreshKey}
                onSynced={triggerRefresh}
                showToast={showToast}
              >
                <Dashboard
                  refreshKey={refreshKey}
                  onDataChanged={triggerRefresh}
                  onEditTx={openEditModal}
                  showToast={showToast}
                />
              </Layout>
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route
          path="/wallets"
          element={
            user ? (
              <Layout
                user={user}
                onLogout={() => setUser(null)}
                onOpenTxModal={openCreateModal}
                refreshKey={refreshKey}
                onSynced={triggerRefresh}
                showToast={showToast}
              >
                <Wallets
                  refreshKey={refreshKey}
                  onDataChanged={triggerRefresh}
                  showToast={showToast}
                />
              </Layout>
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route
          path="/categories"
          element={
            user ? (
              <Layout
                user={user}
                onLogout={() => setUser(null)}
                onOpenTxModal={openCreateModal}
                refreshKey={refreshKey}
                onSynced={triggerRefresh}
                showToast={showToast}
              >
                <Categories
                  refreshKey={refreshKey}
                  onDataChanged={triggerRefresh}
                  showToast={showToast}
                />
              </Layout>
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route path="*" element={<Navigate to={user ? '/dashboard' : '/login'} replace />} />
      </Routes>
    </BrowserRouter>
  );
}