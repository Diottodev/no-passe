import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type AppRole =
  "super_admin" | "admin" | "garcom" | "cozinha" | "entregador" | "caixa" | "demo";

export type CompanyMembership = {
  company_id: string;
  role: AppRole;
  ativo: boolean;
  company: {
    id: string;
    name: string;
    slug: string;
    cor_primaria: string;
    status: "trial" | "active" | "inadimplente" | "suspended" | "inactive";
    plano: "starter" | "pro" | "enterprise";
    trial_ate: string;
    valor_mensal: number;
  } | null;
};

type AuthCtx = {
  user: User | null;
  session: Session | null;
  email: string | null;
  membership: CompanyMembership | null;
  companyId: string | null;
  isSuperAdmin: boolean;
  loading: boolean;
  contextError: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [membership, setMembership] = useState<CompanyMembership | null>(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  const [contextError, setContextError] = useState(false);
  const generation = useRef(0);
  const activeUser = useRef<string | null>(null);
  const loadContext = async (u: User, id = ++generation.current) => {
    const { data: cu, error } = await supabase
      .from("company_user")
      .select(
        "company_id, role, ativo, company:company(id,name,slug,cor_primaria,status,plano,trial_ate,valor_mensal)",
      )
      .eq("user_id", u.id)
      .eq("ativo", true)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    const admin = await supabase.rpc("is_super_admin");
    if (id !== generation.current) return;
    setMembership((cu as unknown as CompanyMembership) ?? null);
    setIsSuperAdmin(admin.data === true);
    setContextError(!!error || !!admin.error);
    setLoading(false);
  };

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (s?.user && s.user.id === activeUser.current && event !== "USER_UPDATED") return;
      const id = ++generation.current;
      activeUser.current = s?.user.id ?? null;
      setMembership(null);
      setIsSuperAdmin(false);
      setContextError(false);
      setLoading(!!s);
      if (s?.user)
        setTimeout(() => {
          if (id === generation.current) void loadContext(s.user, id);
        }, 0);
    });
    return () => {
      generation.current++;
      activeUser.current = null;
      sub.subscription.unsubscribe();
    };
  }, []);

  return (
    <Ctx.Provider
      value={{
        user: session?.user ?? null,
        session,
        email: session?.user?.email ?? null,
        membership,
        companyId: membership?.company_id ?? null,
        isSuperAdmin,
        loading,
        contextError,
        refresh: async () => {
          if (session?.user) await loadContext(session.user);
        },
        signOut: async () => {
          await supabase.auth.signOut();
        },
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth must be inside AuthProvider");
  return c;
}
