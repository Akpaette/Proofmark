import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { registerRetailerSchema } from '../../lib/validation';
import { ProofmarkLogo } from '../../components/brand/ProofmarkLogo';
import { ErrorBanner } from '../../components/ui/StatePrimitives';

const slugify = (text: string) =>
  `${text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${Math.random().toString(36).slice(2, 6)}`;

export const RegisterRetailerPage: React.FC = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    businessName: '',
    ownerName: '',
    email: '',
    phone: '',
    country: 'Nigeria',
    address: '',
    category: 'Electronics & Appliances',
    password: '',
    acceptTerms: false,
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = registerRetailerSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check your details.');
      return;
    }
    setSubmitting(true);
    try {
      const { data: authData, error: signUpError } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: { data: { full_name: parsed.data.ownerName, role: 'retailer_owner' } },
      });
      if (signUpError) throw signUpError;
      const userId = authData.user?.id;
      if (!userId) throw new Error('Account created; please verify your email to finish setup.');

      await supabase.from('profiles').upsert({
        id: userId,
        role: 'retailer_owner',
        full_name: parsed.data.ownerName,
        email: parsed.data.email,
        phone: parsed.data.phone,
      });

      const { data: retailerRow, error: retailerError } = await supabase
        .from('retailers')
        .insert({
          owner_id: userId,
          business_name: parsed.data.businessName,
          slug: slugify(parsed.data.businessName),
          category: parsed.data.category,
          country: parsed.data.country,
          address: parsed.data.address,
          email: parsed.data.email,
          phone: parsed.data.phone,
          terms_accepted_at: new Date().toISOString(),
        })
        .select('id')
        .single();
      if (retailerError) throw retailerError;

      const { error: memberError } = await supabase.from('retailer_members').insert({
        retailer_id: retailerRow.id,
        user_id: userId,
        member_role: 'owner',
      });
      if (memberError) throw memberError;

      navigate('/app/setup', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-canvas px-4 py-8 flex items-center justify-center">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 sm:p-8 shadow-card border border-slate-200/80">
        <ProofmarkLogo showTagline />
        <h1 className="mt-5 text-xl font-bold text-surface-ink">Create Retailer Account</h1>
        {error && <div className="mt-4"><ErrorBanner message={error} /></div>}
        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input type="text" required placeholder="Business Name" value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input type="text" required placeholder="Owner Full Name" value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input type="email" required placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input type="tel" required placeholder="Phone / WhatsApp" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input type="text" required placeholder="Country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
              <option>Electronics & Appliances</option>
              <option>Fashion & Apparel</option>
              <option>Furniture & Home</option>
              <option>General Retail</option>
            </select>
          </div>
          <input type="text" required placeholder="Business Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input type="password" required minLength={8} placeholder="Password (8+ chars)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <label className="flex items-start gap-2 text-xs text-surface-muted">
            <input type="checkbox" checked={form.acceptTerms} onChange={(e) => setForm({ ...form, acceptTerms: e.target.checked })} className="mt-0.5" />
            <span>I accept Proofmark terms and confirm receipts reflect retailer-recorded sales.</span>
          </label>
          <button type="submit" disabled={submitting} className="w-full rounded-xl bg-brand py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
            {submitting ? 'Creating Account...' : 'Create Retailer Account'}
          </button>
        </form>
        <div className="mt-4 flex justify-between text-xs text-surface-muted">
          <Link to="/login" className="text-brand font-medium hover:underline">Sign in</Link>
          <Link to="/scan" className="hover:underline">Continue as Guest</Link>
        </div>
      </div>
    </div>
  );
};
