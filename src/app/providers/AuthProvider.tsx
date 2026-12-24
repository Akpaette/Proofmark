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
      const { data: profileData } = await supabase.from('profiles').select('*').eq('id', activeUser.id).maybeSingle();
      setProfile((profileData as Profile | null) ?? null);

      const { data: membership } = await supabase
        .from('retailer_members')
        .select('retailer_id, retailers(*)')
        .eq('user_id', activeUser.id)
        .limit(1)
        .maybeSingle();

      const joined = (membership as { retailers?: Retailer | Retailer[] | null } | null)?.retailers;
      setRetailer(Array.isArray(joined) ? joined[0] ?? null : joined ?? null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      void loadAccountContext(data.session?.user ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      void loadAccountContext(nextSession?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, [loadAccountContext]);

  const refreshRetailer = useCallback(async () => {
    await loadAccountContext(session?.user ?? null);
  }, [loadAccountContext, session?.user]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setRetailer(null);
  }, []);

  return (
    <AuthContext.Provider value={{ session, user: session?.user ?? null, profile, retailer, loading, refreshRetailer, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
