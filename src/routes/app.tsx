import { createFileRoute, Outlet, Navigate, useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/hooks/useAuth";
import { TenantSidebar, MobileTenantNav } from "@/components/TenantSidebar";
import { TrialBanner } from "@/components/TrialBanner";

export const Route = createFileRoute("/app")({ component: Layout });

function Layout() {
  const { contextError, refresh, signOut, loading, session, membership } = useAuth();
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  if (contextError)
    return (
      <div role="alert" className="p-10 text-center">
        Não foi possível consultar seu restaurante.{" "}
        <button className="underline" onClick={() => refresh()}>
          Tentar novamente
        </button>{" "}
        ·{" "}
        <button className="underline" onClick={() => signOut()}>
          Sair
        </button>
      </div>
    );
  if (loading)
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        Carregando…
      </div>
    );
  if (!session) return <Navigate to="/entrar" />;
  // No company yet? force onboarding
  if (!membership && pathname !== "/app/onboarding") return <Navigate to="/app/onboarding" />;
  if (membership && pathname === "/app/onboarding") return <Navigate to="/app/dashboard" />;
  if (!membership)
    return (
      <main className="min-h-screen bg-surface px-4 py-10">
        <Outlet />
      </main>
    );
  // Suspended -> only configuracoes allowed
  if (membership?.company?.status === "suspended" && !pathname.startsWith("/app/configuracoes")) {
    return <Navigate to="/app/configuracoes" />;
  }
  return (
    <div className="flex min-h-screen bg-surface">
      <TenantSidebar companyName={membership?.company?.name} />
      <div className="flex-1 flex flex-col min-w-0">
        {membership && <TrialBanner membership={membership} />}
        <MobileTenantNav />
        <main className="flex-1 p-6 md:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
