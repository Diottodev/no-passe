-- Smart Food, fresh install only
begin;
do $$ begin if to_regclass('public.company') is not null or to_regclass('public.app_config') is not null or exists(select from auth.users) then raise exception 'Database not empty'; end if; end $$;
-- ============ TYPES ============
CREATE TYPE public.app_role AS ENUM ('super_admin','admin','garcom','cozinha','entregador','caixa','demo');
CREATE TYPE public.order_status AS ENUM ('novo','preparo','pronto','saiu','entregue','cancelado');
CREATE TYPE public.company_status AS ENUM ('trial','active','inadimplente','suspended','inactive');
CREATE TYPE public.plan_tier AS ENUM ('starter','pro','enterprise');

-- ============ UTIL ============
CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

-- ============ APP_CONFIG ============
CREATE TABLE public.app_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton boolean NOT NULL DEFAULT true UNIQUE,
  app_name text DEFAULT 'FoodControl AI',
  super_admin_emails text[] NOT NULL DEFAULT '{}',
  system_settings jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.app_config (singleton, super_admin_emails) VALUES (true, '{}');

-- ============ PROFILES ============
CREATE TABLE public.profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============ COMPANY ============
CREATE TABLE public.company (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  cnpj text,
  email text,
  telefone text,
  whatsapp text,
  endereco jsonb,
  logo_url text,
  cor_primaria text NOT NULL DEFAULT '#EF4444',
  status public.company_status NOT NULL DEFAULT 'trial',
  plano public.plan_tier NOT NULL DEFAULT 'starter',
  valor_mensal numeric NOT NULL DEFAULT 59,
  trial_ate timestamptz NOT NULL DEFAULT (now() + interval '14 days'),
  ultimo_acesso timestamptz,
  business_hours jsonb DEFAULT '{}'::jsonb,
  delivery_fee numeric NOT NULL DEFAULT 0,
  min_order numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============ USER_ROLES ============
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  company_id uuid REFERENCES public.company(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, role, company_id)
);

-- ============ COMPANY_USER ============
CREATE TABLE public.company_user (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.company(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  nome text,
  role public.app_role NOT NULL DEFAULT 'admin',
  ativo boolean NOT NULL DEFAULT true,
  ultimo_login timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(company_id, user_id)
);
CREATE INDEX idx_company_user_user ON public.company_user(user_id) WHERE ativo;

-- ============ MENU ============
CREATE TABLE public.menu_category (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.company(id) ON DELETE CASCADE,
  name text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  image_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_menu_category_company ON public.menu_category(company_id);

CREATE TABLE public.menu_item (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.company(id) ON DELETE CASCADE,
  category_id uuid REFERENCES public.menu_category(id) ON DELETE SET NULL,
  name text NOT NULL,
  description text,
  price numeric NOT NULL DEFAULT 0,
  image_url text,
  available boolean NOT NULL DEFAULT true,
  featured boolean NOT NULL DEFAULT false,
  prep_time_minutes int NOT NULL DEFAULT 15,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_menu_item_company ON public.menu_item(company_id);

CREATE TABLE public.menu_item_extra (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_item_id uuid NOT NULL REFERENCES public.menu_item(id) ON DELETE CASCADE,
  name text NOT NULL,
  price numeric NOT NULL DEFAULT 0,
  max_qty int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============ CUSTOMER / RIDER / ZONE ============
CREATE TABLE public.customer (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.company(id) ON DELETE CASCADE,
  name text NOT NULL,
  phone text NOT NULL,
  email text,
  address jsonb,
  total_orders int NOT NULL DEFAULT 0,
  total_spent numeric NOT NULL DEFAULT 0,
  last_order_at timestamptz,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(company_id, phone)
);

CREATE TABLE public.rider (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.company(id) ON DELETE CASCADE,
  name text NOT NULL,
  phone text NOT NULL,
  vehicle_type text DEFAULT 'moto',
  plate text,
  active boolean NOT NULL DEFAULT true,
  commission_pct numeric NOT NULL DEFAULT 10,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.delivery_zone (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.company(id) ON DELETE CASCADE,
  name text NOT NULL,
  polygon jsonb,
  delivery_fee numeric,
  min_order numeric,
  eta_minutes int NOT NULL DEFAULT 45,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============ ORDER ============
CREATE TABLE public."order" (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.company(id) ON DELETE CASCADE,
  customer_id uuid REFERENCES public.customer(id) ON DELETE SET NULL,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  customer_address jsonb,
  type text NOT NULL DEFAULT 'delivery',
  status public.order_status NOT NULL DEFAULT 'novo',
  payment_method text,
  payment_status text NOT NULL DEFAULT 'pendente',
  subtotal numeric NOT NULL DEFAULT 0,
  delivery_fee numeric NOT NULL DEFAULT 0,
  discount numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  rider_id uuid REFERENCES public.rider(id) ON DELETE SET NULL,
  notes text,
  eta_minutes int,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_order_company ON public."order"(company_id, status);

CREATE TABLE public.order_item (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public."order"(id) ON DELETE CASCADE,
  menu_item_id uuid REFERENCES public.menu_item(id) ON DELETE SET NULL,
  name text NOT NULL,
  qty int NOT NULL DEFAULT 1,
  unit_price numeric NOT NULL,
  total numeric NOT NULL,
  extras jsonb,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============ FINANCIAL ============
CREATE TABLE public.financial_entry (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.company(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'entrada',
  category text,
  description text,
  amount numeric NOT NULL,
  date date NOT NULL DEFAULT CURRENT_DATE,
  status text NOT NULL DEFAULT 'confirmado',
  reference_order_id uuid REFERENCES public."order"(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============ TRIGGERS updated_at ============
DO $$ DECLARE t text; BEGIN
  FOR t IN SELECT unnest(ARRAY['app_config','profiles','company','company_user','menu_category','menu_item','menu_item_extra','customer','rider','delivery_zone','order','financial_entry']) LOOP
    EXECUTE format('CREATE TRIGGER trg_%s_updated BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()', replace(t,'"',''), t);
  END LOOP;
END $$;

-- ============ SECURITY DEFINER FUNCTIONS ============
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.app_config c, auth.users u
    WHERE u.id = auth.uid() AND lower(u.email) = ANY(SELECT lower(unnest(c.super_admin_emails)))
  )
$$;

CREATE OR REPLACE FUNCTION public.current_company_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT company_id FROM public.company_user WHERE user_id = auth.uid() AND ativo ORDER BY created_at LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (user_id, email, full_name)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name')
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END; $$;


CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============ ENABLE RLS ============
ALTER TABLE public.app_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_user ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_category ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_item_extra ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rider ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_zone ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."order" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_entry ENABLE ROW LEVEL SECURITY;

-- ============ POLICIES ============
-- app_config


CREATE POLICY ac_update_super ON public.app_config FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- profiles
CREATE POLICY p_select_self_or_super ON public.profiles FOR SELECT USING (user_id = auth.uid() OR public.is_super_admin());
CREATE POLICY p_insert_self ON public.profiles FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY p_update_self ON public.profiles FOR UPDATE USING (user_id = auth.uid() OR public.is_super_admin());

-- company: members see own; super sees all; anon can SELECT by slug for public menu
CREATE POLICY co_select_member ON public.company FOR SELECT USING (id = public.current_company_id() OR public.is_super_admin());


CREATE POLICY co_update_member ON public.company FOR UPDATE USING (id = public.current_company_id() OR public.is_super_admin());
CREATE POLICY co_delete_super ON public.company FOR DELETE USING (public.is_super_admin());

-- user_roles: self read; super manages
CREATE POLICY ur_select ON public.user_roles FOR SELECT USING (user_id = auth.uid() OR public.is_super_admin());

CREATE POLICY ur_delete_super ON public.user_roles FOR DELETE USING (public.is_super_admin());

-- company_user: self read; member of same company reads; insert by self for own membership
CREATE POLICY cu_select ON public.company_user FOR SELECT USING (user_id = auth.uid() OR company_id = public.current_company_id() OR public.is_super_admin());




-- menu_category: tenant + public anon by company status active
CREATE POLICY mc_select ON public.menu_category FOR SELECT USING (company_id = public.current_company_id() OR public.is_super_admin());

CREATE POLICY mc_cud ON public.menu_category FOR ALL USING (company_id = public.current_company_id() OR public.is_super_admin()) WITH CHECK (company_id = public.current_company_id() OR public.is_super_admin());

-- menu_item
CREATE POLICY mi_select ON public.menu_item FOR SELECT USING (company_id = public.current_company_id() OR public.is_super_admin());

CREATE POLICY mi_cud ON public.menu_item FOR ALL USING (company_id = public.current_company_id() OR public.is_super_admin()) WITH CHECK (company_id = public.current_company_id() OR public.is_super_admin());

-- menu_item_extra
CREATE POLICY me_select ON public.menu_item_extra FOR SELECT USING (EXISTS (SELECT 1 FROM public.menu_item m WHERE m.id = menu_item_extra.menu_item_id AND (m.company_id = public.current_company_id() OR public.is_super_admin())));

CREATE POLICY me_cud ON public.menu_item_extra FOR ALL USING (EXISTS (SELECT 1 FROM public.menu_item m WHERE m.id = menu_item_extra.menu_item_id AND (m.company_id = public.current_company_id() OR public.is_super_admin()))) WITH CHECK (EXISTS (SELECT 1 FROM public.menu_item m WHERE m.id = menu_item_extra.menu_item_id AND (m.company_id = public.current_company_id() OR public.is_super_admin())));

-- customer: tenant only; anon can INSERT (público criando pedido)
CREATE POLICY cs_select ON public.customer FOR SELECT USING (company_id = public.current_company_id() OR public.is_super_admin());

CREATE POLICY cs_cud ON public.customer FOR ALL USING (company_id = public.current_company_id() OR public.is_super_admin()) WITH CHECK (company_id = public.current_company_id() OR public.is_super_admin());

-- rider
CREATE POLICY rd_all ON public.rider FOR ALL USING (company_id = public.current_company_id() OR public.is_super_admin()) WITH CHECK (company_id = public.current_company_id() OR public.is_super_admin());

-- delivery_zone (anon select for public menu)
CREATE POLICY dz_select ON public.delivery_zone FOR SELECT USING (company_id = public.current_company_id() OR public.is_super_admin());

CREATE POLICY dz_cud ON public.delivery_zone FOR ALL USING (company_id = public.current_company_id() OR public.is_super_admin()) WITH CHECK (company_id = public.current_company_id() OR public.is_super_admin());

-- order: tenant + anon INSERT
CREATE POLICY or_select ON public."order" FOR SELECT USING (company_id = public.current_company_id() OR public.is_super_admin());

CREATE POLICY or_cud ON public."order" FOR ALL USING (company_id = public.current_company_id() OR public.is_super_admin()) WITH CHECK (company_id = public.current_company_id() OR public.is_super_admin());

-- order_item: via parent
CREATE POLICY oi_select ON public.order_item FOR SELECT USING (EXISTS (SELECT 1 FROM public."order" o WHERE o.id = order_item.order_id AND (o.company_id = public.current_company_id() OR public.is_super_admin())));

CREATE POLICY oi_cud ON public.order_item FOR ALL USING (EXISTS (SELECT 1 FROM public."order" o WHERE o.id = order_item.order_id AND (o.company_id = public.current_company_id() OR public.is_super_admin()))) WITH CHECK (EXISTS (SELECT 1 FROM public."order" o WHERE o.id = order_item.order_id AND (o.company_id = public.current_company_id() OR public.is_super_admin())));

-- financial_entry
CREATE POLICY fe_all ON public.financial_entry FOR ALL USING (company_id = public.current_company_id() OR public.is_super_admin()) WITH CHECK (company_id = public.current_company_id() OR public.is_super_admin());

CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

-- Storage bucket for tenant logos/photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('tenant-assets', 'tenant-assets', true)
ON CONFLICT (id) DO NOTHING;

-- Public read (bucket is public for logos shown on /pedir/:slug)

CREATE POLICY "tenant_assets_public_read" ON storage.objects
FOR SELECT USING (bucket_id = 'tenant-assets');

-- Authenticated upload restricted to own company folder (path: <company_id>/...)

CREATE POLICY "tenant_assets_insert_own" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'tenant-assets'
  AND (
    public.is_super_admin()
    OR (storage.foldername(name))[1] = public.current_company_id()::text
  )
);


CREATE POLICY "tenant_assets_update_own" ON storage.objects
FOR UPDATE TO authenticated
USING (
  bucket_id = 'tenant-assets'
  AND (
    public.is_super_admin()
    OR (storage.foldername(name))[1] = public.current_company_id()::text
  )
);


CREATE POLICY "tenant_assets_delete_own" ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'tenant-assets'
  AND (
    public.is_super_admin()
    OR (storage.foldername(name))[1] = public.current_company_id()::text
  )
);

-- Revoke EXECUTE from anon/authenticated on internal trigger-only functions
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated, public;

-- Incremental update for an existing Smart Food schema. Keep all restaurant data.




create policy config_admin_read on public.app_config for select to authenticated using (public.is_super_admin());


create policy roles_super_only on public.user_roles for insert to authenticated with check (public.is_super_admin());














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

commit;
select 'SMART_FOOD_SCHEMA_OK' as result, (select count(*) from public.company) as restaurants;