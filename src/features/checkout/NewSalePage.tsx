import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../app/providers/AuthProvider';
import { calculateCheckoutTotals } from '../../lib/validation';
import { formatMoney } from '../../lib/formatters';
import type { PaymentMethod, Product } from '../../types/database.types';
import { ErrorBanner, SuccessBanner } from '../../components/ui/StatePrimitives';

interface DraftLine {
  id: string;
  productId: string | null;
  productName: string;
  serialOrReference: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  warrantyDurationMonths: number;
}

export const NewSalePage: React.FC = () => {
  const navigate = useNavigate();
  const { retailer } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerWhatsapp, setCustomerWhatsapp] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [sendWhatsapp, setSendWhatsapp] = useState(true);
  const [sendEmail, setSendEmail] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('mobile_money');
  const [orderDiscount, setOrderDiscount] = useState(0);
  const [lines, setLines] = useState<DraftLine[]>([
    {
      id: crypto.randomUUID(),
      productId: null,
      productName: '',
      serialOrReference: '',
      quantity: 1,
      unitPrice: 0,
      discountAmount: 0,
      warrantyDurationMonths: retailer?.default_warranty_months ?? 12,
    },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultToken, setResultToken] = useState<string | null>(null);
  const requestKeyRef = useRef<string>(crypto.randomUUID());

  useEffect(() => {
    if (!retailer) return;
    supabase
      .from('products')
      .select('*')
      .eq('business_id', retailer.id)
      .eq('is_archived', false)
      .order('name')
      .then(({ data }) => setProducts((data as Product[]) ?? []));
  }, [retailer]);

  const totals = useMemo(
    () => calculateCheckoutTotals(lines, orderDiscount, retailer?.tax_rate_percent ?? 0),
    [lines, orderDiscount, retailer?.tax_rate_percent]
  );

  const handleSelectProduct = (lineId: string, productId: string) => {
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    setLines((prev) =>
      prev.map((l) =>
        l.id === lineId
          ? {
              ...l,
              productId: prod.id,
              productName: prod.name,
              unitPrice: Number(prod.price),
              warrantyDurationMonths: prod.warranty_duration_months ?? retailer?.default_warranty_months ?? 12,
            }
          : l
      )
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!retailer) return;
    setError(null);
    setSubmitting(true);
    try {
      const channels: Array<'whatsapp' | 'email'> = [];
      if (sendWhatsapp && customerWhatsapp.trim()) channels.push('whatsapp');
      if (sendEmail && customerEmail.trim()) channels.push('email');

      const { data, error: fnErr } = await supabase.functions.invoke('create-sale', {
        body: {
          businessId: retailer.id,
          requestKey: requestKeyRef.current,
          customerName: customerName.trim(),
          customerWhatsapp: customerWhatsapp.trim() || null,
          customerEmail: customerEmail.trim() || null,
          channels,
          paymentMethod,
          discountAmount: orderDiscount,
          taxRatePercent: retailer.tax_rate_percent,
          items: lines.map((l) => ({
            productId: l.productId,
            productName: l.productName.trim() || 'Item',
            serialOrReference: l.serialOrReference.trim() || null,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
            discountAmount: l.discountAmount,
            warrantyDurationMonths: l.warrantyDurationMonths,
          })),
        },
      });
      if (fnErr) throw fnErr;
      setResultToken(data.publicToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const currency = retailer?.currency ?? 'NGN';

  return (
    <div className="max-w-3xl mx-auto p-4 sm:p-6 space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-surface-ink">New Sale & Digital Receipt</h1>
        <button type="button" onClick={() => navigate('/app/dashboard')} className="text-xs text-brand font-medium hover:underline">
          Back to Dashboard
        </button>
      </div>

      {error && <ErrorBanner message={error} />}
      {resultToken && (
        <div className="space-y-3">
          <SuccessBanner message="Sale recorded, warranty activated, and receipt queued." />
          <button
            type="button"
            onClick={() => navigate(`/r/${resultToken}`)}
            className="rounded-xl bg-verified px-4 py-2.5 text-sm font-semibold text-white"
          >
            Open Customer Digital Receipt
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="rounded-2xl bg-white border border-slate-200/80 shadow-card p-5 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input type="text" required placeholder="Customer Name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input type="tel" placeholder="WhatsApp Number" value={customerWhatsapp} onChange={(e) => setCustomerWhatsapp(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input type="email" placeholder="Customer Email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>

        <div className="space-y-3">
          {lines.map((line, idx) => (
            <div key={line.id} className="rounded-xl border border-slate-200 p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-surface-muted">Item #{idx + 1}</span>
                {lines.length > 1 && (
                  <button type="button" onClick={() => setLines((prev) => prev.filter((x) => x.id !== line.id))} className="text-red-600">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select
                  value={line.productId ?? ''}
                  onChange={(e) => handleSelectProduct(line.id, e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="">Manual / Custom Item</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatMoney(Number(p.price), currency)})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Product Name"
                  value={line.productName}
                  onChange={(e) => setLines((prev) => prev.map((x) => (x.id === line.id ? { ...x, productName: e.target.value } : x)))}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Serial / Reference (optional)"
                  value={line.serialOrReference}
                  onChange={(e) => setLines((prev) => prev.map((x) => (x.id === line.id ? { ...x, serialOrReference: e.target.value } : x)))}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" min={1} value={line.quantity} onChange={(e) => setLines((prev) => prev.map((x) => (x.id === line.id ? { ...x, quantity: Number(e.target.value) } : x)))} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder="Qty" />
                  <input type="number" min={0} step="0.01" value={line.unitPrice} onChange={(e) => setLines((prev) => prev.map((x) => (x.id === line.id ? { ...x, unitPrice: Number(e.target.value) } : x)))} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder="Unit Price" />
                </div>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setLines((prev) => [
                ...prev,
                {
                  id: crypto.randomUUID(),
                  productId: null,
                  productName: '',
                  serialOrReference: '',
                  quantity: 1,
                  unitPrice: 0,
                  discountAmount: 0,
                  warrantyDurationMonths: retailer?.default_warranty_months ?? 12,
                },
              ])
            }
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline"
          >
            <Plus className="h-4 w-4" /> Add another item
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-1.5">
              <input type="checkbox" checked={sendWhatsapp} onChange={(e) => setSendWhatsapp(e.target.checked)} /> WhatsApp
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input type="checkbox" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} /> Email
            </label>
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white">
              <option value="mobile_money">Mobile Money</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="bank_transfer">Bank Transfer</option>
            </select>
          </div>

          <div className="text-right text-sm">
            <p className="text-xs text-surface-muted">Subtotal: {formatMoney(totals.subtotal, currency)}</p>
            <p className="text-xs text-surface-muted">Tax: {formatMoney(totals.taxAmount, currency)}</p>
            <p className="font-bold text-surface-ink text-base">Total: {formatMoney(totals.total, currency)}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="number"
            min={0}
            step="0.01"
            value={orderDiscount}
            onChange={(e) => setOrderDiscount(Number(e.target.value))}
            placeholder="Order discount"
            className="w-40 rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <button type="submit" disabled={submitting} className="flex-1 rounded-xl bg-brand py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
            {submitting ? 'Issuing Receipt...' : 'Confirm Sale & Issue Receipt'}
          </button>
        </div>
      </form>
    </div>
  );
};
