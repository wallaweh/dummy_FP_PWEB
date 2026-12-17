import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Wallet } from 'lucide-react';
import { registerUser } from '../services/api';

export default function Register({ showToast }) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError('Password minimal 6 karakter');
      return;
    }

    setLoading(true);
    try {
      await registerUser({ name, email, password });
      showToast?.('Registrasi berhasil! Silakan masuk.');
      navigate('/login');
    } catch (err) {
      setError(err.message || 'Gagal mendaftarkan akun');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F2F7F9] px-4">
      <div className="w-full max-w-md bg-white rounded-2xl border-2 border-[#2B6777] p-8 shadow-sm">
        <div className="flex flex-col items-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-[#2B6777] text-white flex items-center justify-center mb-3">
            <Wallet className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            Daftar <span className="text-[#2B6777]">Where’sMyMoney?</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1">Buat akun baru untuk mulai mencatat keuangan</p>
        </div>

        {error && (
          <div role="alert" className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-slate-700 mb-1">
              Nama Lengkap
            </label>
            <input
              id="name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Muhammad Hanif"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-[#2B6777] focus:ring-2 focus:ring-[#2B6777]/20"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700 mb-1">
              Email
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="hanif@test.com"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-[#2B6777] focus:ring-2 focus:ring-[#2B6777]/20"
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-sm font-medium text-slate-700 mb-1">
              Password (min. 6 karakter)
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-[#2B6777] focus:ring-2 focus:ring-[#2B6777]/20"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-full bg-[#2B6777] hover:bg-[#1E4D59] text-white font-semibold transition disabled:opacity-60 cursor-pointer"
          >
            {loading ? 'Menyimpan...' : 'Daftar Akun'}
          </button>
        </form>

        <p className="text-center text-sm text-slate-600 mt-6">
          Sudah punya akun?{' '}
          <Link to="/login" className="font-semibold text-[#2B6777] hover:underline">
            Masuk di sini
          </Link>
        </p>
      </div>
    </div>
  );
}