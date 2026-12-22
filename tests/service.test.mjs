import test from "node:test";
import assert from "node:assert/strict";
import { advance, cartItems, changeStage, shiftSummary } from "../src/lib/service.ts";

test("mesa e balcão vão direto para conclusão", () => {
  for (const type of ["mesa", "balcao"]) {
    const order = { type, status: "pronto" };
    assert.equal(advance(order).status, "entregue");
    assert.equal(changeStage(order, "saiu", "r1"), order);
  }
});

test("entrega passa pela cozinha, pelo entregador e pelo caixa", () => {
  let order = { type: "delivery", status: "novo", payment_status: "pendente" };
  for (const status of ["preparo", "pronto", "saiu", "entregue"]) {
    assert.equal(advance(order).status, status);
    order = changeStage(order, status, "r2");
    if (status === "saiu") assert.equal(order.rider_id, "r2");
  }
  assert.equal(advance(order), null);
  assert.equal(order.payment_status, "pago");
  assert.equal(order.rider_id, "r2");
  assert.equal(changeStage(order, "cancelado", "r2").rider_id, undefined);
  assert.equal(advance({ status: "cancelado" }), null);
});

test("cardápio indisponível e quantidades zeradas ficam fora da comanda", () => {
  const menu = [
    { id: "a", name: "Arroz", available: true, price: 12 },
    { id: "b", available: false, price: 15 },
    { id: "c", available: true, price: 5 },
  ];
  assert.deepEqual(cartItems(menu, { a: 2, b: 1, c: 0 }), [
    { qty: 2, unit_price: 12, total: 24, name: "Arroz" },
  ]);
});

test("vendas e ticket médio incluem apenas pedidos concluídos", () => {
  assert.equal(shiftSummary([]).average, 0);
  const orders = ["novo", "cancelado", "entregue", "entregue"].map((status, i) => ({
    status,
    total: (i + 1) * 10,
  }));
  assert.deepEqual(shiftSummary(orders), {
    sales: 70,
    active: 1,
    completed: 2,
    canceled: 1,
    average: 35,
  });
});
