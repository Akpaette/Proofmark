import React, { useCallback, useEffect, useState } from 'react';
import { LogOut, RefreshCw, ShieldCheck, Store, Users, CheckCircle2, Clock3 } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { supabase } from '../../lib/supabase';
import { LoadingState, ErrorBanner, EmptyState } from '../../components/ui/StatePrimitives';
import { ProofmarkLogo } from '../../components/brand/ProofmarkLogo';

type BusinessRow = {
  id: string;
  display_name: string;
  legal_name: string;
  email: string;
  category: string | null;
  status: string;
  onboarding_completed: boolean;
  subscription_plan: string;
  created_at: string;
};

export const AdminDashboardPage: React.FC = () => {
  const { user, signOut } = useAuth();
  const [businesses, setBusinesses] = useState<BusinessRow[]>([]);
  const [memberCount, setMemberCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [businessResult, memberResult] = await Promise.all([
      supabase.from('businesses')
        .select('id, display_name, legal_name, email, category, status, onboarding_completed, subscription_plan, created_at')
        .order('created_at', { ascending: false })
        .limit(100),
      supabase.from('business_memberships').select('id', { count: 'exact', head: true }),
    ]);
    if (businessResult.error) {
      setError(businessResult.error.message);
      setBusinesses([]);
    } else {
      setBusinesses((businessResult.data as BusinessRow[]) ?? []);
    }
    if (memberResult.error) {
      setError((current) => current ?? memberResult.error.message);
    } else {
      setMemberCount(memberResult.count ?? 0);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void loadDashboard(); }, [loadDashboard]);

  const activeCount = businesses.filter((business) => business.status === 'active').length;
  const pendingCount = businesses.filter((business) => business.status === 'pending_setup' || !business.onboarding_completed).length;

  return (
    <div className="min-h-screen bg-surface-canvas">
      <header className="border-b border-slate-200 bg-white px-4 py-3.5">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="flex items-center gap-3"><ProofmarkLogo size="sm" /><span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-brand">Platform Admin</span></div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-surface-muted sm:inline">{user?.email}</span>
            <button type="button" onClick={() => void signOut()} className="inline-flex items-center gap-1.5 text-xs font-medium text-surface-muted hover:text-surface-ink"><LogOut className="h-4 w-4" />Sign out</button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-xs font-semibold uppercase tracking-wider text-brand">Platform overview</p><h1 className="mt-1 text-2xl font-bold text-surface-ink">Proofmark administration</h1><p className="mt-1 text-sm text-surface-muted">Monitor retailer registrations and onboarding activity.</p></div>
          <button type="button" onClick={() => void loadDashboard()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-surface-ink hover:bg-slate-50 disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Refresh</button>
        </div>
        {error && <ErrorBanner message={error} onRetry={() => void loadDashboard()} />}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card"><div className="flex items-center justify-between"><span className="text-xs text-surface-muted">Registered businesses</span><Store className="h-5 w-5 text-brand" /></div><p className="mt-2 text-3xl font-bold text-surface-ink">{loading ? '—' : businesses.length}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card"><div className="flex items-center justify-between"><span className="text-xs text-surface-muted">Active businesses</span><CheckCircle2 className="h-5 w-5 text-verified" /></div><p className="mt-2 text-3xl font-bold text-surface-ink">{loading ? '—' : activeCount}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card"><div className="flex items-center justify-between"><span className="text-xs text-surface-muted">Onboarding pending</span><Clock3 className="h-5 w-5 text-amber-600" /></div><p className="mt-2 text-3xl font-bold text-surface-ink">{loading ? '—' : pendingCount}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card"><div className="flex items-center justify-between"><span className="text-xs text-surface-muted">Business memberships</span><Users className="h-5 w-5 text-brand" /></div><p className="mt-2 text-3xl font-bold text-surface-ink">{loading ? '—' : memberCount}</p></div>
        </section>
        <section className="space-y-3">
          <div><h2 className="text-lg font-semibold text-surface-ink">Registered businesses</h2><p className="text-xs text-surface-muted">Latest 100 businesses visible to platform administrators.</p></div>
          {loading ? <LoadingState label="Loading platform data..." /> : businesses.length === 0 ? <EmptyState title="No businesses registered" description="Retailer businesses will appear here after registration." /> : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs text-surface-muted"><tr><th className="px-4 py-3 font-semibold">Business</th><th className="px-4 py-3 font-semibold">Contact email</th><th className="px-4 py-3 font-semibold">Plan</th><th className="px-4 py-3 font-semibold">Status</th><th className="px-4 py-3 font-semibold">Registered</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {businesses.map((business) => <tr key={business.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3"><p className="font-semibold text-surface-ink">{business.display_name}</p><p className="text-xs text-surface-muted">{business.legal_name}</p></td>
                      <td className="px-4 py-3 text-surface-muted">{business.email}</td>
                      <td className="px-4 py-3 capitalize text-surface-muted">{business.subscription_plan.replaceAll('_', ' ')}</td>
                      <td className="px-4 py-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${business.status === 'active' ? 'bg-emerald-50 text-emerald-700' : business.status === 'suspended' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>{business.status.replaceAll('_', ' ')}</span></td>
                      <td className="px-4 py-3 text-xs text-surface-muted">{new Date(business.created_at).toLocaleDateString()}</td>
                    </tr>)}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
        <div className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50 p-3 text-xs text-blue-900"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /><p>Administrative data is read through Supabase Row Level Security using your platform-admin claim. This console currently provides read-only monitoring; account suspension, billing changes and user management are not enabled.</p></div>
      </main>
    </div>
  );
};
