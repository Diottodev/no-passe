import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

test("PostgreSQL: onboarding, tenant isolation, pricing, rollback and private tracking", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const sql = async (query, args) => (await db.query(query, args)).rows[0];
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql as $$
      select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid;
    $$;
    grant usage on schema auth to authenticated, anon;
    create schema storage;
    create table storage.buckets(id text primary key, name text, public boolean);
    create table storage.objects(bucket_id text, name text);
    create function storage.foldername(text) returns text[] language sql as $$ select string_to_array($1,'/'); $$;
  `);
  const migrations = new URL("../supabase/migrations/", import.meta.url);
  for (const file of readdirSync(migrations)
    .sort()
    .filter((name) => name.endsWith(".sql") && name >= "20260523151700")) {
    await db.exec(readFileSync(new URL(file, migrations), "utf8"));
  }
  const a = crypto.randomUUID(),
    b = crypto.randomUUID();
  await sql("insert into auth.users values ($1,'a@example.test','{}'),($2,'b@example.test','{}')", [
    a,
    b,
  ]);
  const login = (id) =>
    db.exec("reset role; set role authenticated; set request.jwt.claim.sub='" + id + "';");
  const logout = () => db.exec("reset role; reset request.jwt.claim.sub; set role anon;");
  const setup = {
    name: "Café",
    slug: "cafe",
    color: "#885533",
    cats: [{ name: "Lanches", items: [{ name: "Misto", price: 12.9 }] }],
    zones: [{ name: "Sul", fee: 5, eta: 30 }],
  };
  const open = () => sql("select public.open_restaurant($1) slug", [JSON.stringify(setup)]);
  await login(a);
  assert.equal((await sql("select is_super_admin() yes")).yes, false);
  assert.equal((await open()).slug, "cafe");
  await assert.rejects(open(), /conta sem restaurante/);
  await assert.rejects(sql("update company set status='suspended'"), /Acesso restrito/);
  const shop = await sql("select * from company");
  const item = await sql("select * from menu_item");
  const extra = await sql(
    "insert into menu_item_extra (menu_item_id, name, price) values ($1,'Ovo',2) returning id",
    [item.id],
  );
  await login(b);
  await assert.rejects(
    sql("insert into company_user(company_id,user_id,email) values ($1,$2,'b@example.test')", [
      shop.id,
      b,
    ]),
    /permission denied|row-level/,
  );
  assert.notEqual((await open()).slug, "cafe");
  const other = await sql("select * from menu_item");
  assert.notEqual(other.id, item.id);
  await logout();
  for (const table of ["customer", '"order"', "order_item", "company", "app_config"]) {
    await assert.rejects(sql("select * from " + table), /permission denied/);
  }
  const { menu } = await sql("select store_menu('cafe') menu");
  assert.equal(menu.company.cnpj, undefined);
  assert.equal(menu.items.length, 1);
  const line = { id: item.id, qty: 2, extras: [extra.id], price: 0.01 };
  const buyer = {
    name: "Teste",
    phone: "11999999999",
    zone: menu.zones[0].id,
    address: "Rua de Teste, 5",
    payment: "Pix",
  };
  const order = (cart, expected = 34.8) =>
    sql("select place_order('cafe',$1,$2,$3) token", [
      JSON.stringify(cart),
      JSON.stringify(buyer),
      expected,
    ]);
  await assert.rejects(order([line], 0.02), /Preço alterado/);
  await assert.rejects(order([line, { ...line, id: other.id }]), /indisponível/);
  await assert.rejects(order([{ ...line, qty: -1 }]), /Quantidade/);
  await assert.rejects(order([{ ...line, extras: [extra.id, extra.id] }]), /Adicional/);
  const { token } = await order([line]);
  const track = async (slug = "cafe") =>
    (await sql("select track_order($1,$2) receipt", [slug, token])).receipt;
  const receipt = await track();
  assert.equal(receipt.total, 34.8);
  assert.equal(receipt.items.length, 1);
  assert.ok(!JSON.stringify(receipt).includes(buyer.phone));
  assert.equal(await track("outro"), null);
  await login(b);
  assert.equal(await sql('select * from "order"'), undefined);
  assert.equal(await sql("select * from customer"), undefined);
  await login(a);
  assert.equal((await sql("select total_orders from customer")).total_orders, 1);
  await sql("update \"order\" set status='preparo'");
  await sql("update menu_item set available=false");
  await logout();
  assert.equal((await track()).status, "preparo");
  await assert.rejects(order([line]), /indisponível/);
});
