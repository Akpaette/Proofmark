import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Package, FileText, Users, LogOut } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../app/providers/AuthProvider';
import { formatMoney } from '../../lib/formatters';
import { ProofmarkLogo } from '../../components/brand/ProofmarkLogo';
import { EmptyState, LoadingState } from '../../components/ui/StatePrimitives';

interface SaleRow {
  id: string;
  receipt_number: string;
  customer_name_snapshot: string;
  total_amount: number;
  currency: string;
  public_token: string;
  issued_at: string;
}

export const RetailerDashboardPage: React.FC = () => {
  const { retailer, signOut } = useAuth();
  const [sales, setSales] = useState<SaleRow[]>([]);
  const [productCount, setProductCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!retailer) return;
    setLoading(true);
    Promise.all([
      supabase.from('sales').select('id, receipt_number, customer_name_snapshot, total_amount, currency, public_token, issued_at').eq('business_id', retailer.id).order('issued_at', { ascending: false }).limit(10),
      supabase.from('products').select('id', { count: 'exact', head: true }).eq('business_id', retailer.id).eq('is_archived', false),
    ]).then(([salesRes, prodRes]) => {
      setSales((salesRes.data as SaleRow[]) ?? []);
      setProductCount(prodRes.count ?? 0);
      setLoading(false);
    });
  }, [retailer]);

  if (!retailer) return null;

  const totalSales = sales.reduce((acc, s) => acc + Number(s.total_amount), 0);

  return (
    <div className="min-h-screen bg-surface-canvas">
      <header className="bg-white border-b border-slate-200 px-4 py-3.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <ProofmarkLogo size="sm" />
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-surface-ink">{retailer.business_name}</span>
            <button type="button" onClick={() => void signOut()} className="inline-flex items-center gap-1 text-xs text-surface-muted hover:text-surface-ink">
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {retailer.member_role !== 'viewer' && <Link to="/app/sales/new" className="flex items-center justify-center gap-2 rounded-2xl bg-brand p-4 text-sm font-semibold text-white hover:bg-brand-hover shadow-card">
            <PlusCircle className="h-4 w-4" /> New Sale
          </Link>
          <Link to="/app/catalogue" className="flex items-center justify-center gap-2 rounded-2xl bg-white border border-slate-200 p-4 text-sm font-semibold text-surface-ink hover:bg-slate-50">
            <Package className="h-4 w-4 text-brand" /> Catalogue ({productCount})
          </Link>
          {['owner','admin'].includes(retailer.member_role ?? '') && <Link to="/app/setup" className="flex items-center justify-center gap-2 rounded-2xl bg-white border border-slate-200 p-4 text-sm font-semibold text-surface-ink hover:bg-slate-50">
            <FileText className="h-4 w-4 text-brand" /> Business Setup
          </Link>
          <Link to="/scan" className="flex items-center justify-center gap-2 rounded-2xl bg-white border border-slate-200 p-4 text-sm font-semibold text-surface-ink hover:bg-slate-50">
            <Users className="h-4 w-4 text-verified" /> QR Lookup
          </Link>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-card p-5">
          <p className="text-xs text-surface-muted">Recent Sales Volume</p>
          <p className="text-2xl font-bold text-surface-ink mt-1">{formatMoney(totalSales, retailer.currency)}</p>
        </div>

        {loading ? (
          <LoadingState label="Loading recent transactions..." />
        ) : sales.length === 0 ? (
          <EmptyState
            title="No receipts issued yet"
            description="Record your first sale to issue a digital receipt and activate warranty tracking."
            action={<Link to="/app/sales/new" className="rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white">Create First Sale</Link>}
          />
        ) : (
          <div className="rounded-2xl bg-white border border-slate-200/80 shadow-card divide-y divide-slate-100">
            {sales.map((sale) => (
              <Link key={sale.id} to={`/r/${sale.public_token}`} className="flex items-center justify-between p-4 hover:bg-slate-50">
                <div>
                  <p className="text-sm font-semibold text-surface-ink">{sale.receipt_number}</p>
                  <p className="text-xs text-surface-muted">{sale.customer_name_snapshot} • {new Date(sale.issued_at).toLocaleDateString()}</p>
                </div>
                <span className="text-sm font-bold text-verified">{formatMoney(Number(sale.total_amount), sale.currency)}</span>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};
