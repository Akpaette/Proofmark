import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Printer, Share2, ShieldCheck } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { formatMoney } from '../../lib/formatters';
import { ProofmarkLogo } from '../../components/brand/ProofmarkLogo';
import { ErrorBanner, LoadingState } from '../../components/ui/StatePrimitives';

interface ReceiptPayload {
  sale: {
    receipt_number: string;
    customer_name_snapshot: string;
    currency: string;
    subtotal_amount: number;
    discount_amount: number;
    tax_amount: number;
    total_amount: number;
    payment_method: string;
    payment_status: string;
    issued_at: string;
  };
  retailer: {
    business_name: string;
    phone: string;
    email: string;
    address: string | null;
    receipt_footer_message: string | null;
  };
  items: Array<{
    id: string;
    product_name_snapshot: string;
    serial_or_reference: string | null;
    quantity: number;
    line_total: number;
    warranty_duration_months: number;
    passport_token: string;
  }>;
}

export const PublicReceiptPage: React.FC = () => {
  const { publicToken } = useParams<{ publicToken: string }>();
  const [data, setData] = useState<ReceiptPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!publicToken) return;
    setLoading(true);
    supabase.functions
      .invoke('public-receipt', { body: null })
      .then(async () => {
        const base = import.meta.env.VITE_SUPABASE_URL;
        const res = await fetch(`${base}/functions/v1/public-receipt?token=${encodeURIComponent(publicToken)}`);
        if (!res.ok) throw new Error('Receipt not found or expired.');
        const json = (await res.json()) as ReceiptPayload;
        setData(json);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load receipt.'))
      .finally(() => setLoading(false));
  }, [publicToken]);

  if (loading) return <LoadingState label="Loading digital receipt..." />;
  if (error || !data) {
    return (
      <div className="max-w-md mx-auto p-6">
        <ErrorBanner message={error ?? 'Receipt unavailable.'} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-canvas px-4 py-6">
      <div className="max-w-md mx-auto rounded-2xl bg-white border border-slate-200/80 shadow-card p-6 space-y-5">
        <div className="flex items-center justify-between">
          <ProofmarkLogo size="sm" />
          <span className="inline-flex items-center gap-1 rounded-full bg-verified-soft px-2.5 py-1 text-xs font-medium text-verified">
            <ShieldCheck className="h-3.5 w-3.5" />
            Recorded by Retailer
          </span>
        </div>

        <div className="border-t border-b border-slate-100 py-3">
          <h1 className="text-lg font-bold text-surface-ink">{data.retailer.business_name}</h1>
          <p className="text-xs text-surface-muted">Receipt #{data.sale.receipt_number} • {new Date(data.sale.issued_at).toLocaleDateString()}</p>
          <p className="text-xs text-surface-muted mt-0.5">Customer: {data.sale.customer_name_snapshot}</p>
        </div>

        <div className="space-y-3">
          {data.items.map((item) => (
            <div key={item.id} className="flex items-start justify-between gap-3 text-sm">
              <div>
                <p className="font-medium text-surface-ink">{item.product_name_snapshot} × {item.quantity}</p>
                {item.serial_or_reference && <p className="text-xs font-mono text-surface-muted">SN: {item.serial_or_reference}</p>}
                <Link to={`/p/${item.passport_token}`} className="text-xs text-brand font-medium hover:underline">
                  View Product Info & Warranty →
                </Link>
              </div>
              <span className="font-semibold text-surface-ink">{formatMoney(item.line_total, data.sale.currency)}</span>
            </div>
          ))}
        </div>

        <div className="border-t border-slate-100 pt-3 space-y-1 text-sm">
          <div className="flex justify-between text-surface-muted"><span>Subtotal</span><span>{formatMoney(data.sale.subtotal_amount, data.sale.currency)}</span></div>
          <div className="flex justify-between text-surface-muted"><span>Discount</span><span>-{formatMoney(data.sale.discount_amount, data.sale.currency)}</span></div>
          <div className="flex justify-between text-surface-muted"><span>Tax</span><span>{formatMoney(data.sale.tax_amount, data.sale.currency)}</span></div>
          <div className="flex justify-between font-bold text-surface-ink text-base pt-1"><span>Total</span><span>{formatMoney(data.sale.total_amount, data.sale.currency)}</span></div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" onClick={() => window.print()} className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 py-2.5 text-xs font-semibold text-surface-ink hover:bg-slate-50">
            <Printer className="h-4 w-4" /> Print / Save PDF
          </button>
          <button
            type="button"
            onClick={() => navigator.share?.({ title: `Receipt ${data.sale.receipt_number}`, url: window.location.href })}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-brand py-2.5 text-xs font-semibold text-white hover:bg-brand-hover"
          >
            <Share2 className="h-4 w-4" /> Share Link
          </button>
        </div>

        {data.retailer.receipt_footer_message && (
          <p className="text-center text-xs text-surface-muted">{data.retailer.receipt_footer_message}</p>
        )}
      </div>
    </div>
  );
};
