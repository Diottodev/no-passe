import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { DragDropContext, Droppable, Draggable, type DropResult } from "@hello-pangea/dnd";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { brl } from "@/lib/format";
import { toast } from "sonner";

export const Route = createFileRoute("/app/pedidos")({ component: Pedidos });

type Status = "novo" | "preparo" | "pronto" | "saiu" | "entregue" | "cancelado";
const COLS: { id: Status; label: string }[] = [
  { id: "novo", label: "Novo" },
  { id: "preparo", label: "Preparo" },
  { id: "pronto", label: "Pronto" },
  { id: "saiu", label: "Saiu" },
  { id: "entregue", label: "Entregue" },
  { id: "cancelado", label: "Cancelado" },
];

function Pedidos() {
  const { companyId } = useAuth();
  const qc = useQueryClient();
  const [query, setQuery] = useState("");
  const {
    data: orders = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    refetchInterval: 15000,
    queryKey: ["orders", companyId],
    enabled: !!companyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("order")
        .select(
          "id,customer_name,customer_phone,customer_address,payment_method,status,total,created_at,type,notes,order_item(qty,name,extras,notes)",
        )
        .eq("company_id", companyId!)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });
  const move = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: Status }) => {
      const { error } = await supabase
        .from("order")
        .update({ status })
        .eq("company_id", companyId!)
        .eq("id", id)
        .select("id")
        .single();
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["orders"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const onDragEnd = (r: DropResult) => {
    if (!r.destination || r.destination.droppableId === r.source.droppableId || move.isPending)
      return;
    move.mutate({ id: r.draggableId, status: r.destination.droppableId as Status });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pedidos"
        description="Arraste a comanda ou escolha a próxima etapa. Atualização a cada 15 segundos."
      />
      <input
        className="rounded border bg-card px-3 py-2 w-full max-w-sm"
        type="search"
        aria-label="Buscar pedido"
        placeholder="Cliente ou item"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {isLoading && <p role="status">Consultando pedidos…</p>}
      {isError && (
        <p role="alert">
          Falha ao consultar a fila.{" "}
          <button className="underline" onClick={() => refetch()}>
            Tentar de novo
          </button>
        </p>
      )}
      <DragDropContext onDragEnd={onDragEnd}>
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-3">
          {COLS.map((col) => {
            const list = orders.filter(
              (o) =>
                o.status === col.id &&
                [o.customer_name, ...o.order_item.map((i) => i.name)].some((text) =>
                  text.toLowerCase().includes(query.toLowerCase().trim()),
                ),
            );
            return (
              <div key={col.id} className="rounded-lg bg-muted/40 p-2">
                <div className="px-2 py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {col.label} ({list.length})
                </div>
                <Droppable droppableId={col.id}>
                  {(p) => (
                    <div ref={p.innerRef} {...p.droppableProps} className="space-y-2 min-h-16">
                      {list.map((o, idx) => (
                        <Draggable key={o.id} draggableId={o.id} index={idx}>
                          {(dp) => (
                            <Card
                              ref={dp.innerRef}
                              {...dp.draggableProps}
                              {...dp.dragHandleProps}
                              className="p-4 text-sm rounded-md shadow-sm"
                            >
                              <div className="font-medium">{o.customer_name}</div>
                              <div className="text-xs text-muted-foreground">
                                {brl(o.total)} ·{" "}
                                {new Date(o.created_at).toLocaleTimeString("pt-BR", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </div>
                              <ul className="border-t border-dashed my-2 pt-2">
                                {o.order_item.map((item, index) => (
                                  <li key={index}>
                                    {item.qty}× {item.name}
                                    {Array.isArray(item.extras) &&
                                      item.extras.map((extra, i) => (
                                        <div key={i} className="text-xs">
                                          + {String((extra as { name: string })?.name ?? "")}
                                        </div>
                                      ))}
                                    {item.notes && <em className="block text-xs">{item.notes}</em>}
                                  </li>
                                ))}
                              </ul>
                              <div className="mb-2 text-xs break-words">
                                <div>
                                  #{o.id.slice(0, 8).toUpperCase()} · {o.payment_method}
                                </div>
                                <a
                                  className="underline"
                                  href={"tel:" + o.customer_phone.replace(/\D/g, "")}
                                >
                                  {o.customer_phone}
                                </a>
                                <p>{(o.customer_address as { line?: string } | null)?.line}</p>
                              </div>
                              {o.notes && (
                                <p className="mb-2 break-words text-primary">{o.notes}</p>
                              )}
                              <select
                                aria-label={"Etapa de " + o.customer_name}
                                className="w-full border p-2 rounded"
                                value={o.status}
                                disabled={move.isPending}
                                onChange={(e) =>
                                  move.mutate({ id: o.id, status: e.target.value as Status })
                                }
                              >
                                {COLS.map((option) => (
                                  <option key={option.id} value={option.id}>
                                    {option.label}
                                  </option>
                                ))}
                              </select>
                            </Card>
                          )}
                        </Draggable>
                      ))}
                      {p.placeholder}
                      {list.length === 0 && (
                        <p className="text-xs text-muted-foreground p-2">Vazio</p>
                      )}
                    </div>
                  )}
                </Droppable>
              </div>
            );
          })}
        </div>
      </DragDropContext>
    </div>
  );
}
