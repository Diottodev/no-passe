import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, Bike, Clock3, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { useShift } from "@/hooks/useShift";
import { brl } from "@/lib/format";
import { demoRiders, type DemoOrder } from "@/lib/demoData";
import { advance, channels, stages, type Channel, type Status } from "@/lib/service";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { NewTicket } from "@/components/NewTicket";

export const Route = createFileRoute("/demo/pedidos")({ component: Page });
const views = {
  Cozinha: ["novo", "preparo", "pronto"],
  "Em rota": ["saiu"],
  Histórico: ["entregue", "cancelado"],
} satisfies Record<string, Status[]>;
type View = keyof typeof views;

function Page() {
  const { orders, move, restore } = useShift();
  const [view, setView] = useState<View>("Cozinha");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string>();
  const [creating, setCreating] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const current = orders.find((o) => o.id === selected);
  const visible = orders.filter((o) =>
    ("#" + o.number + " " + o.customer_name + " " + o.items.map((i) => i.name).join(" "))
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  function update(order: DemoOrder, status: Status) {
    move(order.id, status);
    setSelected(undefined);
    const message = {
      novo: "recebido",
      preparo: "em preparo",
      pronto: "pronto",
      saiu: "em rota",
      entregue: "concluído",
      cancelado: "cancelado",
    };
    toast("Pedido #" + order.number + " " + message[status], {
      id: "move-" + order.id,
      action: { label: "Desfazer", onClick: () => restore(order, status) },
    });
  }

  return (
    <>
      <div className="shift-heading">
        <h1>Pedidos</h1>
        <button className="sf-action" onClick={() => setCreating(true)}>
          <Plus size={18} /> Novo pedido
        </button>
      </div>
      <div className="board-controls">
        <div role="group" aria-label="Filtrar pedidos">
          {(Object.keys(views) as View[]).map((key) => (
            <button key={key} aria-pressed={view === key} onClick={() => setView(key)}>
              {key}{" "}
              <b>{orders.filter((o) => (views[key] as Status[]).includes(o.status)).length}</b>
            </button>
          ))}
        </div>
        <label className="ticket-search">
          <Search size={16} />
          <input
            type="search"
            aria-label="Buscar pedidos"
            placeholder="Nº, cliente ou item"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      {view === "Cozinha" && (
        <div className="stage-jumps">
          {views.Cozinha.map((stage) => (
            <button
              key={stage}
              disabled={!visible.some((o) => o.status === stage)}
              onClick={() =>
                document.getElementById("stage-" + stage)?.scrollIntoView({ block: "start" })
              }
            >
              {stages[stage]}
            </button>
          ))}
        </div>
      )}
      <div className="ticket-board" data-view={view}>
        {views[view].map((status) => {
          const list = visible
            .filter((o) => o.status === status)
            .sort(
              (a, b) =>
                (Date.parse(a.created_at) - Date.parse(b.created_at)) *
                (view === "Histórico" ? -1 : 1),
            );
          return (
            <section id={"stage-" + status} key={status} data-status={status}>
              <h2>
                {stages[status]} <span>{list.length}</span>
              </h2>
              <div className="ticket-list">
                {list.map((o) => {
                  const next = advance(o);
                  const age = Math.max(0, Math.floor((now - Date.parse(o.created_at)) / 60000));
                  return (
                    <article key={o.id} className="kitchen-ticket">
                      <button
                        className="ticket-detail"
                        aria-label={"Detalhes do pedido " + o.number}
                        onClick={() => setSelected(o.id)}
                      >
                        <span className="ticket-line">
                          <b>#{o.number}</b>
                          {next && (
                            <span className={age >= 35 ? "delayed" : ""}>
                              <Clock3 size={14} />
                              {age} min
                            </span>
                          )}
                        </span>
                        <span className="ticket-line">
                          <strong>{o.customer_name}</strong>
                          <small>{channels[o.type as Channel]}</small>
                        </span>
                        <span className="ticket-items">
                          {o.items.map((i, k) => (
                            <span key={k}>
                              <b>{i.qty}×</b> {i.name}
                            </span>
                          ))}
                        </span>
                        {o.notes && <em>{o.notes}</em>}
                        <span className="ticket-line ticket-payment">
                          {o.payment_method} · {o.payment_status}
                          <strong>{brl(o.total)}</strong>
                        </span>
                      </button>
                      {next && (
                        <button className="ticket-advance" onClick={() => update(o, next.status)}>
                          {next.label}
                          <ArrowRight size={16} />
                        </button>
                      )}
                    </article>
                  );
                })}
                {!list.length && (
                  <p className="empty-stage">
                    {query ? "Nenhum resultado" : "Sem pedidos nesta etapa"}
                  </p>
                )}
              </div>
            </section>
          );
        })}
      </div>
      {creating && (
        <NewTicket
          onClose={() => setCreating(false)}
          onCreated={(n) => {
            setCreating(false);
            setQuery("");
            setView("Cozinha");
            toast.success("Pedido #" + n + " recebido", {
              action: {
                label: "Localizar",
                onClick: () => {
                  setView("Cozinha");
                  setQuery("#" + n);
                },
              },
            });
          }}
        />
      )}
      {current && (
        <Dialog
          open
          onOpenChange={(v) => {
            if (!v) setSelected(undefined);
          }}
        >
          <DialogContent className="ticket-dialog max-h-[94dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Pedido #{current.number}</DialogTitle>
              <DialogDescription>
                {current.customer_name} · {channels[current.type as Channel]} ·{" "}
                {current.customer_phone}
              </DialogDescription>
            </DialogHeader>
            {current.customer_address && <span>{current.customer_address.line}</span>}
            {current.rider_id && (
              <span className="flex gap-2">
                <Bike size={18} />
                {demoRiders.find((r) => r.id === current.rider_id)?.name}
              </span>
            )}
            <div className="space-y-1 border-y border-dashed py-3">
              {current.items.map((i, k) => (
                <div key={k} className="ticket-line">
                  {i.qty}× {i.name}
                  <span>{brl(i.total)}</span>
                </div>
              ))}
              {!!current.notes && <p className="break-words italic">{current.notes}</p>}
              {!!current.discount && (
                <p className="ticket-line">
                  Desconto<span>− {brl(current.discount)}</span>
                </p>
              )}
              {!!current.delivery_fee && (
                <p className="ticket-line">
                  Entrega<span>{brl(current.delivery_fee)}</span>
                </p>
              )}
            </div>
            <strong className="ticket-line">
              {current.payment_method} · {current.payment_status}
              <span>{brl(current.total)}</span>
            </strong>
            <label>
              Mudar etapa
              <select
                value={current.status}
                onChange={(e) => update(current, e.target.value as Status)}
              >
                {Object.entries(stages)
                  .filter(([id]) => id !== "saiu" || current.type === "delivery")
                  .map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
              </select>
            </label>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
