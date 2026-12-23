import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  ClipboardList,
  UtensilsCrossed,
  Truck,
  Users,
  DollarSign,
  BarChart3,
  RotateCcw,
  UserCog,
  Settings,
} from "lucide-react";

import { Brand } from "@/components/Brand";
const demoGroups = [
  {
    label: "Serviço",
    items: [
      { to: "/demo/pedidos", label: "Pedidos", icon: ClipboardList },
      { to: "/demo/cardapio", label: "Cardápio", icon: UtensilsCrossed },
      { to: "/demo/entregas", label: "Entregas", icon: Truck },
      { to: "/demo/clientes", label: "Clientes", icon: Users },
    ],
  },
  {
    label: "Resultados",
    items: [
      { to: "/demo/dashboard", label: "Resumo do turno", icon: LayoutDashboard },
      { to: "/demo/financeiro", label: "Financeiro", icon: DollarSign },
      { to: "/demo/relatorios", label: "Relatórios", icon: BarChart3 },
      { to: "/demo/ai-growth", label: "Reativação", icon: RotateCcw },
    ],
  },
  {
    label: "Gestão",
    items: [
      { to: "/demo/equipe", label: "Equipe", icon: UserCog },
      { to: "/demo/configuracoes", label: "Configurações", icon: Settings },
    ],
  },
] as const;

export function DemoSidebar() {
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  return (
    <aside className="service-sidebar">
      <Link to="/" aria-label="PuxaComanda · início">
        <Brand />
      </Link>
      <nav aria-label="Seções do restaurante">
        {demoGroups.map((g) => (
          <section key={g.label}>
            <h2>{g.label}</h2>
            {g.items.map((it) => (
              <Link key={it.to} to={it.to} aria-current={pathname === it.to ? "page" : undefined}>
                <it.icon size={18} strokeWidth={1.8} />
                {it.label}
              </Link>
            ))}
          </section>
        ))}
      </nav>
      <span className="checker" />
    </aside>
  );
}

export function MobileDemoNav() {
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  return (
    <nav
      aria-label="Seções do restaurante"
      className="flex gap-1 overflow-x-auto border-b bg-surface px-4 py-2 md:hidden"
    >
      {demoGroups.map((g) =>
        g.items.map((it) => {
          const active = pathname === it.to;
          return (
            <Link
              key={it.to}
              to={it.to}
              className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition ${active ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-muted-foreground hover:bg-muted"}`}
            >
              {it.label}
            </Link>
          );
        }),
      )}
    </nav>
  );
}
