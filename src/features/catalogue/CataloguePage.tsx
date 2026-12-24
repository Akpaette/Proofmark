import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../app/providers/AuthProvider';
import { formatMoney } from '../../lib/formatters';
import type { Product } from '../../types/database.types';
import { EmptyState, ErrorBanner, LoadingState, SuccessBanner } from '../../components/ui/StatePrimitives';

export const CataloguePage: React.FC = () => {
  const { retailer } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [price, setPrice] = useState('');
  const [warrantyMonths, setWarrantyMonths] = useState('12');

  const loadProducts = async () => {
    if (!retailer) return;
    setLoading(true);
    const { data, error: err } = await supabase
      .from('products')
      .select('*')
      .eq('business_id', retailer.id)
      .eq('is_archived', false)
      .order('created_at', { ascending: false });
    if (err) setError(err.message);
    else setProducts((data as Product[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    void loadProducts();
  }, [retailer]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!retailer) return;
    setError(null);
    setNotice(null);
    const { error: insErr } = await supabase.from('products').insert({
      business_id: retailer.id,
      name: name.trim(),
      brand: brand.trim() || null,
      model: model.trim() || null,
      price: Number(price),
      currency: retailer.currency,
      warranty_duration_months: Number(warrantyMonths),
    });
    if (insErr) {
      setError(insErr.message);
      return;
    }
    setName('');
    setBrand('');
    setModel('');
    setPrice('');
    setNotice('Product added to catalogue.');
    await loadProducts();
  };

  if (!retailer) return null;

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-5">
      <h1 className="text-xl font-bold text-surface-ink">Product Catalogue</h1>
      {error && <ErrorBanner message={error} />}
      {notice && <SuccessBanner message={notice} />}

      {['owner','admin','manager'].includes(retailer.member_role ?? '') && <form onSubmit={handleAdd} className="rounded-2xl bg-white border border-slate-200/80 shadow-card p-4 grid grid-cols-1 sm:grid-cols-5 gap-3">
        <input type="text" required placeholder="Product name" value={name} onChange={(e) => setName(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2" />
        <input type="text" placeholder="Brand" value={brand} onChange={(e) => setBrand(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        <input type="text" placeholder="Model" value={model} onChange={(e) => setModel(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        <input type="number" required min={0} step="0.01" placeholder="Price" value={price} onChange={(e) => setPrice(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        <input type="number" min={0} max={120} placeholder="Warranty months" value={warrantyMonths} onChange={(e) => setWarrantyMonths(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        <button type="submit" className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover">Add Product</button>
      </form>}

      {loading ? (
        <LoadingState label="Loading products..." />
      ) : products.length === 0 ? (
        <EmptyState title="No products yet" description="Add products above for faster checkout and warranty tracking." />
      ) : (
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-card divide-y divide-slate-100">
          {products.map((p) => (
            <div key={p.id} className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-surface-ink">{p.name}</p>
                <p className="text-xs text-surface-muted">{[p.brand, p.model].filter(Boolean).join(' • ') || 'Standard'} • Warranty: {p.warranty_duration_months ?? retailer.default_warranty_months}m</p>
              </div>
              <span className="text-sm font-bold text-surface-ink">{formatMoney(Number(p.price), p.currency)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
