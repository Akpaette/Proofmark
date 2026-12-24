import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../app/providers/AuthProvider';
import { businessSetupSchema, type BusinessSetupInput } from '../../lib/validation';
import { ProofmarkLogo } from '../../components/brand/ProofmarkLogo';
import { ErrorBanner, LoadingState, SuccessBanner } from '../../components/ui/StatePrimitives';

export const BusinessSetupPage: React.FC = () => {
  const navigate = useNavigate();
  const { retailer, loading, refreshRetailer } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState<BusinessSetupInput>({
    businessName: '',
    phone: '',
    email: '',
    address: '',
    currency: 'NGN',
    taxRatePercent: 0,
    receiptPrefix: 'PM',
    defaultWarrantyMonths: 12,
    receiptFooterMessage: 'Thank you for your purchase! Keep this digital receipt for warranty support.',
    subscriptionPlan: 'free_trial',
  });

  useEffect(() => {
    if (!retailer) return;
    setForm({
      businessName: retailer.business_name,
      phone: retailer.phone,
      email: retailer.email,
      address: retailer.address ?? '',
      currency: (retailer.currency as BusinessSetupInput['currency']) || 'NGN',
      taxRatePercent: Number(retailer.tax_rate_percent ?? 0),
      receiptPrefix: retailer.receipt_prefix || 'PM',
      defaultWarrantyMonths: retailer.default_warranty_months ?? 12,
      receiptFooterMessage: retailer.receipt_footer_message ?? '',
      subscriptionPlan: retailer.subscription_plan || 'free_trial',
    });
  }, [retailer]);

  if (loading) return <LoadingState label="Loading business profile..." />;
  if (!retailer) return <div className="max-w-lg mx-auto p-6"><ErrorBanner message="No retailer account linked." /></div>;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(null);
    const parsed = businessSetupSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid settings.');
      return;
    }
    setSaving(true);
    try {
      const { error: upErr } = await supabase
        .from('retailers')
        .update({
          business_name: parsed.data.businessName,
          phone: parsed.data.phone,
          email: parsed.data.email,
          address: parsed.data.address,
          currency: parsed.data.currency,
          tax_rate_percent: parsed.data.taxRatePercent,
          receipt_prefix: parsed.data.receiptPrefix,
          default_warranty_months: parsed.data.defaultWarrantyMonths,
          receipt_footer_message: parsed.data.receiptFooterMessage,
          subscription_plan: parsed.data.subscriptionPlan,
          updated_at: new Date().toISOString(),
        })
        .eq('id', retailer.id);
      if (upErr) throw upErr;
      await refreshRetailer();
      setSaved('Business setup saved.');
      navigate('/app/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save setup.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-canvas px-4 py-8">
      <div className="max-w-2xl mx-auto rounded-2xl bg-white p-6 sm:p-8 shadow-card border border-slate-200/80">
        <ProofmarkLogo />
        <h1 className="mt-4 text-xl font-bold text-surface-ink">Business Setup</h1>
        <div className="mt-3 space-y-2">
          {error && <ErrorBanner message={error} />}
          {saved && <SuccessBanner message={saved} />}
        </div>
        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input type="text" value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder="Business Name" />
            <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value as BusinessSetupInput['currency'] })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
              <option value="NGN">NGN (₦)</option>
              <option value="USD">USD ($)</option>
              <option value="GBP">GBP (£)</option>
              <option value="EUR">EUR (€)</option>
            </select>
            <input type="text" maxLength={6} value={form.receiptPrefix} onChange={(e) => setForm({ ...form, receiptPrefix: e.target.value.toUpperCase() })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder="Prefix (e.g. PM)" />
            <input type="number" min={0} max={120} value={form.defaultWarrantyMonths} onChange={(e) => setForm({ ...form, defaultWarrantyMonths: Number(e.target.value) })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder="Warranty Months" />
          </div>
          <textarea rows={3} value={form.receiptFooterMessage} onChange={(e) => setForm({ ...form, receiptFooterMessage: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <button type="submit" disabled={saving} className="w-full rounded-xl bg-brand py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
            {saving ? 'Saving Setup...' : 'Save & Continue'}
          </button>
        </form>
      </div>
    </div>
  );
};
