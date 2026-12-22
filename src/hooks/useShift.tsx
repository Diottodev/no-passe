import { createContext, useContext, useEffect, useState } from "react";
import { demoItems, demoOrders, demoRiders, type DemoOrder } from "@/lib/demoData";
import { changeStage, type Status } from "@/lib/service";

const initial = { orders: demoOrders, menu: demoItems };
const key = "smartfood.demo.shift.v1";

export function useShiftState() {
  const [shift, setShift] = useState(initial);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || "null");
      if (Array.isArray(saved?.orders) && Array.isArray(saved.menu)) setShift(saved);
    } catch {
      /* O modo privado pode recusar o armazenamento. */
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      sessionStorage.setItem(key, JSON.stringify(shift));
    } catch {
      /* Mantém a demonstração em memória. */
    }
  }, [shift, loaded]);

  function move(id: string, status: Status) {
    setShift((state) => ({
      ...state,
      orders: state.orders.map((order) =>
        order.id === id ? changeStage(order, status, demoRiders[0].id) : order,
      ),
    }));
  }
  function restore(order: DemoOrder, expected: Status) {
    setShift((state) => ({
      ...state,
      orders: state.orders.map((o) => (o.id === order.id && o.status === expected ? order : o)),
    }));
  }
  function add(order: DemoOrder) {
    setShift((state) => ({ ...state, orders: [order, ...state.orders] }));
  }
  function toggle(id: string) {
    setShift((state) => ({
      ...state,
      menu: state.menu.map((item) =>
        item.id === id ? { ...item, available: !item.available } : item,
      ),
    }));
  }
  function reset() {
    const offset = Date.now() - Date.parse(demoOrders[0].created_at) - 60_000;
    setShift({
      menu: demoItems,
      orders: demoOrders.map((order) => ({
        ...order,
        created_at: new Date(Date.parse(order.created_at) + offset).toISOString(),
      })),
    });
  }
  return { ...shift, add, move, restore, toggle, reset };
}

export const ShiftContext = createContext<ReturnType<typeof useShiftState> | null>(null);

export function useShift() {
  const state = useContext(ShiftContext);
  if (!state) throw new Error("Turno não iniciado");
  return state;
}
