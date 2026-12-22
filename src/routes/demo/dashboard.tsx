import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { useShift } from "@/hooks/useShift";
import { brl } from "@/lib/format";
import { shiftSummary, stages, type Status } from "@/lib/service";

export const Route = createFileRoute("/demo/dashboard")({ component: Page });

function Page() {
  const { orders } = useShift();
  const summary = shiftSummary(orders);
  const products = new Map<string, number>();
  for (const order of orders) {
    if (order.status === "cancelado") continue;
    for (const item of order.items)
      products.set(item.name, (products.get(item.name) || 0) + item.qty);
  }
  const best = [...products.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Resumo do turno"
        description="As vendas incluem apenas pedidos concluídos."
        actions={
          <Link className="sf-action" to="/demo/pedidos">
            Ver pedidos →
          </Link>
        }
      />
      <dl className="shift-summary">
        {[
          ["Vendas", brl(summary.sales)],
          ["Ticket médio", brl(summary.average)],
          ["Em aberto", summary.active],
          ["Concluídos", summary.completed],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="shift-list">
          <h2>Fila de pedidos</h2>
          {Object.entries(stages).map(([key, label]) => {
            const count = orders.filter((o) => o.status === (key as Status)).length;
            return (
              <div key={key}>
                <span>{label}</span>
                <meter min={0} max={orders.length} value={count} aria-label={label} />
                <b>{count}</b>
              </div>
            );
          })}
        </section>
        <section className="shift-list">
          <h2>Mais pedidos</h2>
          {best.map(([name, count]) => (
            <div key={name}>
              <span>{name}</span>
              <b>{count} un.</b>
            </div>
          ))}
          {!best.length && <p>Sem itens neste turno.</p>}
        </section>
      </div>
    </div>
  );
}
