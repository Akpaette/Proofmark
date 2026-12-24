import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase';
import type { Profile, Retailer } from '../../types/database.types';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  retailer: Retailer | null;
  loading: boolean;
  refreshRetailer: () => Promise<void>;
  signOut: () => Promise<void>;
}
const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const mapBusiness = (row: any, role: string): Retailer => ({
  id: row.id,
  owner_id: row.created_by,
  owner_name: row.owner_name ?? null,
  business_name: row.display_name,
  slug: row.slug,
  category: row.category ?? 'General Retail',
  country: row.country_code ?? 'NG',
  address: row.address_line1,
  email: row.email,
  phone: row.phone ?? '',
  logo_url: row.logo_path,
  currency: row.currency_code ?? 'NGN',
  tax_rate_percent: Number(row.tax_rate_percent ?? 0),
  receipt_prefix: row.receipt_prefix ?? 'PM',
  next_receipt_seq: Number(row.next_receipt_seq ?? 1),
  receipt_footer_message: row.receipt_footer_message,
  default_warranty_months: Number(row.default_warranty_months ?? 12),
  subscription_plan: row.subscription_plan ?? 'free_trial',
  account_status: row.status === 'suspended' ? 'suspended' : 'active',
  terms_accepted_at: row.created_at,
  member_role: role,
  onboarding_completed: Boolean(row.onboarding_completed),
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [retailer, setRetailer] = useState<Retailer | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAccountContext = useCallback(async (activeUser: User | null) => {
    if (!activeUser) {
      setProfile(null);
      setRetailer(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [{ data: profileData, error: profileError }, { data: membership, error: membershipError }] = await Promise.all([
        supabase.from('profiles').select('id, full_name, phone, avatar_path').eq('id', activeUser.id).maybeSingle(),
        supabase.from('business_memberships')
          .select('business_id, role, businesses(*)')
          .eq('user_id', activeUser.id)
          .eq('is_active', true)
          .limit(1)
          .maybeSingle(),
      ]);
      if (profileError) throw profileError;
      if (membershipError) throw membershipError;
      setProfile((profileData as Profile | null) ?? null);
      const business = (membership as any)?.businesses;
      setRetailer(business ? mapBusiness(Array.isArray(business) ? business[0] : business, (membership as any).role) : null);
    } catch (error) {
      console.error('Unable to load Proofmark account context', error);
      setProfile(null);
      setRetailer(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setSession(data.session);
      void loadAccountContext(data.session?.user ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      void loadAccountContext(nextSession?.user ?? null);
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [loadAccountContext]);

  const refreshRetailer = useCallback(async () => {
    await loadAccountContext(session?.user ?? null);
  }, [loadAccountContext, session?.user]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setRetailer(null);
  }, []);

  return <AuthContext.Provider value={{ session, user: session?.user ?? null, profile, retailer, loading, refreshRetailer, signOut }}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
