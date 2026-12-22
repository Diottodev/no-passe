import type { DemoItem, DemoOrder } from "./demoData.ts";

export type Status = DemoOrder["status"];
export const stages = {
  novo: "Recebidos",
  preparo: "Em preparo",
  pronto: "Prontos",
  saiu: "Em rota",
  entregue: "Concluídos",
  cancelado: "Cancelados",
};
export const channels = { delivery: "Entrega", balcao: "Balcão", mesa: "Mesa" };
export type Channel = keyof typeof channels;

export function advance({ status, type }: DemoOrder) {
  switch (status) {
    case "novo":
      return { label: "Iniciar preparo", status: "preparo" } as const;
    case "preparo":
      return { label: "Marcar pronto", status: "pronto" } as const;
    case "pronto":
      if (type === "delivery") return { label: "Enviar para entrega", status: "saiu" } as const;
      return { label: "Concluir pedido", status: "entregue" } as const;
    case "saiu":
      return { label: "Confirmar entrega", status: "entregue" } as const;
    default:
      return null;
  }
}

export function changeStage(order: DemoOrder, status: Status, riderId: string): DemoOrder {
  if (order.type !== "delivery" && status === "saiu") return order;
  return {
    ...order,
    status,
    rider_id:
      order.type === "delivery" && (status === "saiu" || status === "entregue")
        ? (order.rider_id ?? riderId)
        : undefined,
    payment_status: status === "entregue" ? "pago" : order.payment_status,
  };
}

export function cartItems(menu: DemoItem[], quantities: Record<string, number>) {
  return menu
    .filter((item) => item.available && quantities[item.id] > 0)
    .map((item) => {
      const qty = quantities[item.id];
      return { name: item.name, qty, unit_price: item.price, total: item.price * qty };
    });
}

export function shiftSummary(orders: DemoOrder[]) {
  const completed = orders.filter((order) => order.status === "entregue");
  const sales = completed.reduce((sum, order) => sum + order.total, 0);
  const canceled = orders.filter((order) => order.status === "cancelado").length;
  return {
    sales,
    completed: completed.length,
    canceled,
    active: orders.length - canceled - completed.length,
    average: completed.length ? sales / completed.length : 0,
  };
}
