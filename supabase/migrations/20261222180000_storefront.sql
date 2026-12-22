-- Incremental update for an existing Smart Food schema. Keep all restaurant data.
drop trigger if exists on_auth_user_created_bootstrap_admin on auth.users;
drop trigger if exists on_auth_user_created_profile on auth.users;
drop policy if exists ac_select_auth on public.app_config;
drop policy if exists ac_select_anon on public.app_config;
create policy config_admin_read on public.app_config for select to authenticated using (public.is_super_admin());
drop policy if exists co_insert_auth on public.company;
drop policy if exists ur_insert_super on public.user_roles;
create policy roles_super_only on public.user_roles for insert to authenticated with check (public.is_super_admin());
drop policy if exists cu_insert on public.company_user;
drop policy if exists cu_update on public.company_user;
drop policy if exists cu_delete on public.company_user;
drop policy if exists co_select_anon_public on public.company;
drop policy if exists mc_select_anon on public.menu_category;
drop policy if exists mi_select_anon on public.menu_item;
drop policy if exists me_select_anon on public.menu_item_extra;
drop policy if exists dz_select_anon on public.delivery_zone;
drop policy if exists cs_insert_anon on public.customer;
drop policy if exists or_insert_anon on public."order";
drop policy if exists oi_insert_anon on public.order_item;
drop policy if exists "anon can view order by id for active tenants" on public."order";
drop policy if exists "anon can view order items for active tenants" on public.order_item;

-- Explicit privileges also work for projects without default Data API grants.
revoke all on public.app_config, public.profiles, public.company, public.company_user, public.user_roles,
 public.menu_category, public.menu_item, public.menu_item_extra, public.delivery_zone, public.customer,
 public."order", public.order_item, public.rider, public.financial_entry from public, anon, authenticated;
grant select, update on public.profiles, public.app_config to authenticated;
grant select on public.user_roles, public.company_user to authenticated;
grant select, update, delete on public.company to authenticated;
grant select, insert, update, delete on public.menu_category, public.menu_item, public.menu_item_extra,
 public.delivery_zone, public.customer, public."order", public.order_item, public.rider, public.financial_entry to authenticated;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon, authenticated;
revoke execute on function public.current_company_id(), public.is_super_admin() from public, anon;
grant execute on function public.current_company_id(), public.is_super_admin() to authenticated;

-- Store owners cannot change their subscription or reactivate a suspended company.
create function public.guard_subscription() returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' and not public.is_super_admin()
      and (new.id,new.status,new.plano,new.valor_mensal,new.trial_ate)
       is distinct from (old.id,old.status,old.plano,old.valor_mensal,old.trial_ate) then
    raise exception 'Acesso restrito.';
  end if;
  return new;
end $$;
revoke execute on function public.guard_subscription() from public, anon, authenticated;
create trigger guard_subscription before update on public.company for each row execute function public.guard_subscription();

create function public.open_restaurant(details jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  owner_email text;
  base text := left(details->>'slug',64);
  chosen text := base;
  store uuid;
  category uuid;
  cat jsonb;
  product jsonb;
  zone jsonb;
  position int := 0;
begin
  select email into owner_email from auth.users where id=owner_id for update;
  if owner_email is null or public.current_company_id() is not null then
    raise exception 'Entre com uma conta sem restaurante.';
  end if;
  if coalesce(trim(details->>'name'),'')='' or coalesce(base,'') !~ '^[a-z0-9-]+$'
     or details->>'color' !~ '^#[0-9A-Fa-f]{6}$' or length(details::text)>100000 then
    raise exception 'Confira o nome e a cor do restaurante.';
  end if;
  loop
    insert into public.company(name, slug, telefone, cnpj, cor_primaria, logo_url, status, valor_mensal)
    values(trim(details->>'name'),chosen,details->>'phone',nullif(details->>'cnpj',''),
      details->>'color',nullif(details->>'logo',''),'active',0)
    on conflict (slug) do nothing returning id into store;
    exit when store is not null;
    chosen := base || '-' || left(gen_random_uuid()::text,6);
  end loop;
  insert into public.company_user(company_id,user_id,email,nome,role)
    select store,owner_id,owner_email,raw_user_meta_data->>'full_name','admin' from auth.users where id=owner_id;
  for cat in select value from jsonb_array_elements(details->'cats') loop
    continue when trim(cat->>'name')='';
    insert into public.menu_category(company_id,name,sort_order)
      values(store,trim(cat->>'name'),position) returning id into category;
    position := position+1;
    for product in select value from jsonb_array_elements(cat->'items') loop
      continue when trim(product->>'name')='';
      if (product->>'price')::numeric not between 0 and 999999 then raise exception 'Preço inválido.'; end if;
      insert into public.menu_item(company_id,category_id,name,price)
        values(store,category,trim(product->>'name'),round((product->>'price')::numeric,2));
    end loop;
  end loop;
  for zone in select value from jsonb_array_elements(details->'zones') loop
    continue when trim(zone->>'name')='';
    if (zone->>'fee')::numeric not between 0 and 999999 or (zone->>'eta')::int not between 1 and 1440
      then raise exception 'Confira a taxa e o prazo de entrega.'; end if;
    insert into public.delivery_zone(company_id,name,delivery_fee,eta_minutes)
      values(store,trim(zone->>'name'),round((zone->>'fee')::numeric,2),(zone->>'eta')::int);
  end loop;
  return chosen;
end $$;
revoke execute on function public.open_restaurant(jsonb) from public,anon;
grant execute on function public.open_restaurant(jsonb) to authenticated;

create function public.store_menu(store_slug text)
returns jsonb language sql stable security definer set search_path = '' as $$
  with shop as (select * from public.company where slug=store_slug and status in ('active','trial')),
  categories as (select m.id,m.name,m.sort_order from public.menu_category m join shop c on c.id=m.company_id where m.active),
  products as (select i.id,i.name,i.description,i.price,i.category_id,i.image_url from public.menu_item i
    join shop c on c.id=i.company_id where i.available and i.price>=0 and
    (i.category_id is null or i.category_id in (select id from categories)))
  select jsonb_build_object(
    'company',jsonb_build_object('name',c.name,'cor_primaria',c.cor_primaria,'delivery_fee',c.delivery_fee,'min_order',c.min_order),
    'cats',(select jsonb_agg(t order by sort_order,name) from categories t),
    'items',(select jsonb_agg(p order by name) from products p),
    'extras',(select jsonb_agg(jsonb_build_object('id',e.id,'menu_item_id',e.menu_item_id,'name',e.name,'price',e.price))
      from public.menu_item_extra e join products p on p.id=e.menu_item_id where e.price>=0 and e.max_qty>0),
    'zones',(select jsonb_agg(jsonb_build_object('id',z.id,'name',z.name,'fee',z.delivery_fee,'min',z.min_order,'eta',z.eta_minutes) order by z.name)
      from public.delivery_zone z where z.company_id=c.id and z.active)
  ) from shop c;
$$;

-- Old order IDs may already have been public. Only new orders get a tracking link.
alter table public."order" add column tracking_token uuid unique;
create function public.place_order(store_slug text, cart jsonb, buyer jsonb, expected numeric)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  shop public.company;
  zone public.delivery_zone;
  product public.menu_item;
  line jsonb;
  phone_number text := regexp_replace(buyer->>'phone','[^0-9]','','g');
  customer_name text := trim(buyer->>'name');
  address jsonb;
  extra_list jsonb;
  extra_cost numeric;
  price numeric;
  qty int;
  fee numeric;
  minimum numeric;
  amount numeric := 0;
  client_id uuid;
  ticket uuid;
  token uuid := gen_random_uuid();
begin
  if jsonb_typeof(cart) is distinct from 'array' or jsonb_array_length(cart) not between 1 and 50
    or coalesce(length(customer_name),0) not between 2 and 120
    or coalesce(length(phone_number),0) not between 10 and 13
    or coalesce(length(trim(buyer->>'address')),0) not between 5 and 300
    or coalesce(buyer->>'payment','') not in ('Pix','Dinheiro','Cartão')
    or length(buyer::text)>3000 or length(cart::text)>50000 then
    raise exception 'Confira os itens, nome, telefone com DDD e endereço.';
  end if;
  select * into shop from public.company where slug=store_slug and status in ('active','trial') for share;
  if not found then raise exception 'Restaurante indisponível.'; end if;
  if exists(select from public.delivery_zone where company_id=shop.id and active) then
    select * into zone from public.delivery_zone where company_id=shop.id and active and id=(buyer->>'zone')::uuid for share;
    if not found then raise exception 'Selecione uma área de entrega.'; end if;
  end if;
  fee := coalesce(zone.delivery_fee,shop.delivery_fee);
  minimum := coalesce(zone.min_order,shop.min_order);
  address := jsonb_build_object('line',trim(buyer->>'address'),'zone',zone.name);
  insert into public.customer(company_id,name,phone,address) values(shop.id,customer_name,phone_number,address)
    on conflict (company_id,phone) do update set last_order_at=now() returning id into client_id;
  insert into public."order"(company_id,customer_id,customer_name,customer_phone,customer_address,
    delivery_fee,payment_method,notes,eta_minutes,tracking_token)
    values(shop.id,client_id,customer_name,phone_number,address,fee,buyer->>'payment',
           nullif(buyer->>'notes',''),zone.eta_minutes,token) returning id into ticket;
  for line in select value from jsonb_array_elements(cart) loop
    qty := (line->>'qty')::int;
    if qty is null or qty not between 1 and 99 or jsonb_typeof(line->'extras') is distinct from 'array' then
      raise exception 'Quantidade ou adicionais inválidos.';
    end if;
    select * into product from public.menu_item i where i.company_id=shop.id and i.available and i.price>=0
      and i.id=(line->>'id')::uuid and (i.category_id is null or exists(
        select from public.menu_category c where c.id=i.category_id and c.company_id=shop.id and c.active)) for share;
    if not found then raise exception 'Produto indisponível. Atualize o cardápio.'; end if;
    select coalesce(jsonb_agg(jsonb_build_object('name',name,'price',price_value)),'[]'::jsonb),coalesce(sum(price_value),0)
      into extra_list,extra_cost from (
        select e.name,e.price as price_value from public.menu_item_extra e where e.menu_item_id=product.id
          and e.price>=0 and e.max_qty>0 and e.id in (select value::uuid from jsonb_array_elements_text(line->'extras'))
      ) extras;
    if jsonb_array_length(extra_list)<>jsonb_array_length(line->'extras') then raise exception 'Adicional indisponível.'; end if;
    price := product.price+extra_cost;
    insert into public.order_item(order_id,menu_item_id,name,qty,unit_price,total,extras,notes)
      values(ticket,product.id,product.name,qty,price,price*qty,extra_list,nullif(line->>'notes',''));
    amount := amount+price*qty;
  end loop;
  if amount<minimum then raise exception 'Pedido abaixo do mínimo para entrega.'; end if;
  if fee<0 or amount+fee is distinct from expected then raise exception 'Preço alterado. Atualize o cardápio antes de confirmar.'; end if;
  update public."order" set subtotal=amount,total=amount+fee where id=ticket;
  update public.customer set total_orders=total_orders+1,total_spent=total_spent+amount+fee,last_order_at=now() where id=client_id;
  return token;
end $$;

create function public.track_order(store_slug text, token uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('number',left(o.id::text,8),'status',o.status,'eta_minutes',o.eta_minutes,'total',o.total,
    'subtotal',o.subtotal,'delivery_fee',o.delivery_fee,'payment_method',o.payment_method,
    'items',(select jsonb_agg(jsonb_build_object('name',i.name,'qty',i.qty,'total',i.total))
      from public.order_item i where i.order_id=o.id))
  from public."order" o join public.company c on c.id=o.company_id
  where o.tracking_token=token and c.slug=store_slug;
$$;
revoke execute on function public.store_menu(text), public.place_order(text,jsonb,jsonb,numeric), public.track_order(text,uuid) from public;
grant execute on function public.store_menu(text), public.place_order(text,jsonb,jsonb,numeric), public.track_order(text,uuid) to anon, authenticated;
notify pgrst, 'reload schema';
