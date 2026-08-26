import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageSquare, Eye, EyeOff, Lock, Mail, Shield, Users } from 'lucide-react';
import useAuthStore from '../store/authStore';
import { login } from '../api/auth.api';
import Button from '../components/common/Button';

export default function LoginPage() {
  const navigate = useNavigate();
  const { setAuth, user } = useAuthStore();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Redirect if already logged in
  useEffect(() => {
    if (user) navigate(user.role === 'Admin' ? '/admin' : '/chat', { replace: true });
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const res = await login(form.email, form.password);
      const { accessToken, user: userData } = res.data.data;
      setAuth(userData, accessToken);
      navigate('/chat', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid email or password. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const fillDemoAdmin = () => {
    setForm({ email: 'admin@teamchat.com', password: 'Admin@1234' });
    setError('');
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-slate-50 via-teal-50/25 to-slate-100 p-4 relative select-none">
      <div className="relative w-full max-w-md">
        {/* Logo & Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl shadow-md mb-3.5 bg-white ring-4 ring-teal-50">
            <img src="/logo.png" alt="Deft Connect Logo" className="w-9 h-9 object-contain" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Deft Connect</h1>
          <p className="text-sm text-slate-500 mt-1">Real-time team messaging & management</p>
        </div>

        {/* Card */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-7 sm:p-8 shadow-card">
          <h2 className="text-base font-bold text-slate-800 mb-5">Sign in to your account</h2>

          <form onSubmit={handleSubmit} className="space-y-4" id="login-form">
            {/* Email */}
            <div>
              <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="input-base pl-10 text-slate-900 bg-slate-50 focus:bg-white border-slate-300"
                  placeholder="admin@teamchat.com"
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-password"
                  type={showPw ? 'text' : 'password'}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="input-base pl-10 pr-10 text-slate-900 bg-slate-50 focus:bg-white border-slate-300"
                  placeholder="••••••••"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer p-1"
                  tabIndex={-1}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Error message */}
            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium animate-fade-in">
                {error}
              </div>
            )}

            {/* Submit */}
            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={isLoading}
              className="w-full mt-2 font-semibold shadow-xs"
              id="login-submit-btn"
            >
              Sign In
            </Button>
          </form>

          {/* Quick Demo Fill Pill */}
          {/* <div className="mt-5 pt-4 border-t border-slate-100 text-center">
            <p className="text-2xs text-slate-400 font-medium mb-2">Default Admin Account</p>
            <button
              type="button"
              onClick={fillDemoAdmin}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-semibold transition-colors cursor-pointer border border-teal-200/60"
            >
              <Shield size={12} />
              <span>Fill Admin: admin@teamchat.com</span>
            </button>
          </div> */}
        </div>

        <p className="text-center text-xs text-slate-400 mt-5">
          Role-Based Access Control • Connecting Team
        </p>
      </div>
    </div>
  );
}
