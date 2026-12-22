import { useState } from "react";
import { Plus, Minus, Search } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useShift } from "@/hooks/useShift";
import { brl } from "@/lib/format";
import { demoCompany, demoCustomers } from "@/lib/demoData";
import { channels, cartItems, type Channel } from "@/lib/service";

export function NewTicket({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (n: number) => void;
}) {
  const { menu, add, orders } = useShift();
  const [customer, setCustomer] = useState(demoCustomers[0]);
  const [type, setType] = useState<Channel>("balcao");
  const [query, setQuery] = useState("");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState("");
  const items = cartItems(menu, counts);
  const subtotal = items.reduce((sum, item) => sum + item.total, 0);
  const fee = type === "delivery" ? demoCompany.delivery_fee : 0;
  const options = menu.filter(
    (item) =>
      item.available && item.name.toLocaleLowerCase().includes(query.toLocaleLowerCase().trim()),
  );

  function save() {
    if (!items.length) return;
    const number = Math.max(...orders.map((order) => order.number)) + 1;
    add({
      number,
      id: "ticket-" + number,
      type,
      items,
      notes: notes.trim(),
      status: "novo",
      customer_name: customer.name,
      customer_phone: customer.phone,
      customer_address: type === "delivery" ? customer.address : undefined,
      payment_method: "Pix",
      payment_status: "pendente",
      created_at: new Date().toISOString(),
      subtotal,
      delivery_fee: fee,
      discount: 0,
      total: subtotal + fee,
    });
    onCreated(number);
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="ticket-dialog max-h-[94dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Novo pedido</DialogTitle>
          <DialogDescription>
            Escolha um cliente fictício e simule uma venda por Pix.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <label>
            Cliente
            <select
              value={customer.id}
              onChange={(e) => setCustomer(demoCustomers.find((c) => c.id === e.target.value)!)}
            >
              {demoCustomers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Atendimento
            <select value={type} onChange={(e) => setType(e.target.value as Channel)}>
              {Object.entries(channels).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {type === "delivery" && (
          <p className="text-sm">
            {customer.address.line} · Frete {brl(fee)}
          </p>
        )}
        <label className="ticket-search">
          <Search size={16} />
          <input
            type="search"
            placeholder="Buscar no cardápio"
            aria-label="Buscar no cardápio"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="ticket-menu">
          {options.map((item) => {
            const qty = counts[item.id] || 0;
            return (
              <div key={item.id}>
                <div className="flex-1">
                  {item.name}
                  <small>{brl(item.price)}</small>
                </div>
                <button
                  disabled={!qty}
                  aria-label={"Retirar " + item.name}
                  onClick={() => setCounts({ ...counts, [item.id]: qty - 1 })}
                >
                  <Minus size={14} />
                </button>
                <b>{qty}</b>
                <button
                  aria-label={"Adicionar " + item.name}
                  disabled={qty >= 99}
                  onClick={() => setCounts({ ...counts, [item.id]: qty + 1 })}
                >
                  <Plus size={14} />
                </button>
              </div>
            );
          })}
          {!options.length && <p className="p-4">Nenhum item disponível para essa busca.</p>}
        </div>
        {items.length > 0 && (
          <p className="text-sm" aria-live="polite">
            {items.map((item) => item.qty + "× " + item.name).join(" · ")}
          </p>
        )}
        <input
          aria-label="Observação"
          placeholder="Observação para a cozinha"
          value={notes}
          maxLength={120}
          onChange={(e) => setNotes(e.target.value)}
        />
        <button className="sf-action" disabled={!items.length} onClick={save}>
          Enviar à cozinha · {brl(subtotal + fee)}
        </button>
      </DialogContent>
    </Dialog>
  );
}
