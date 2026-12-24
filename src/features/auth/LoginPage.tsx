import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { ProofmarkLogo } from '../../components/brand/ProofmarkLogo';
import { ErrorBanner } from '../../components/ui/StatePrimitives';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError) throw authError;
      navigate('/app/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-canvas px-4 py-8 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 sm:p-8 shadow-card border border-slate-200/80">
        <ProofmarkLogo showTagline />
        <h1 className="mt-5 text-xl font-bold text-surface-ink">Sign in to Proofmark</h1>
        <p className="mt-1 text-sm text-surface-muted">Retailers manage receipts & warranties; customers can continue as guest.</p>
        {error && <div className="mt-4"><ErrorBanner message={error} /></div>}
        <form onSubmit={handleLogin} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-surface-ink mb-1">Email</label>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-surface-ink mb-1">Password</label>
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <button type="submit" disabled={loading} className="w-full rounded-xl bg-brand py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
        <div className="mt-4 space-y-2.5">
          <Link to="/scan" className="block w-full text-center rounded-xl border border-slate-300 py-2.5 text-sm font-medium text-surface-ink hover:bg-slate-50">
            Continue as Guest
          </Link>
          <p className="text-center text-xs text-surface-muted">
            New retailer? <Link to="/register" className="text-brand font-medium hover:underline">Register your business</Link>
          </p>
        </div>
      </div>
    </div>
  );
};
