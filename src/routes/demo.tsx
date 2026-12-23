import { createFileRoute, Navigate, Outlet, Link, useRouterState } from "@tanstack/react-router";
import { DemoSidebar, MobileDemoNav } from "@/components/DemoSidebar";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { ShiftContext, useShiftState, useShift } from "@/hooks/useShift";
import { demoCompany } from "@/lib/demoData";
import { Brand } from "@/components/Brand";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogContent,
  DialogDescription,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/demo")({ component: Layout });

function Layout() {
  const state = useShiftState();
  return (
    <ShiftContext.Provider value={state}>
      <Service />
    </ShiftContext.Provider>
  );
}

function Service() {
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const [confirm, setConfirm] = useState(false);
  const { reset } = useShift();
  if (pathname.replace(/\/$/, "") === "/demo") return <Navigate to="/demo/pedidos" replace />;
  return (
    <div className="service">
      <DemoSidebar />
      <div className="min-w-0 flex-1">
        <header className="service-header">
          <Link to="/" aria-label="PuxaComanda · início" className="md:hidden">
            <Brand />
          </Link>
          <b className="hidden md:block">{demoCompany.name}</b>
          <small>Demo<span className="hidden sm:inline">nstração</span></small>
          <button
            type="button"
            aria-label="Reiniciar demonstração"
            onClick={() => setConfirm(true)}
          >
            <RotateCcw size={15} /> <span className="hidden sm:block">Reiniciar</span>
          </button>
          {!import.meta.env.VITE_DEMO_ONLY && <Link to="/entrar">Entrar</Link>}
        </header>
        <MobileDemoNav />
        <main key={pathname} className="service-main">
          <Outlet />
        </main>
        <Dialog open={confirm} onOpenChange={setConfirm}>
          <DialogContent className="ticket-dialog">
            <DialogHeader>
              <DialogTitle>Reiniciar demonstração?</DialogTitle>
              <DialogDescription>
                Os pedidos e o cardápio desta aba voltarão ao estado inicial.
              </DialogDescription>
            </DialogHeader>
            <button
              className="sf-action"
              onClick={() => {
                reset();
                setConfirm(false);
              }}
            >
              Reiniciar turno
            </button>
            <button onClick={() => setConfirm(false)}>Continuar turno</button>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
