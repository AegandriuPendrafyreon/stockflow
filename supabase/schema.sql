-- StockFlow database
-- Open the Supabase SQL Editor, paste this entire file, and run it.
-- It is safe to run again. A second run adds the launch rules without deleting data.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  business_name text not null,
  currency text not null default 'USD',
  setup_complete boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  description text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete restrict,
  name text not null,
  sku text not null,
  quantity integer not null check (quantity >= 0),
  unit_cost numeric(12, 2) not null default 0 check (unit_cost >= 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  supplier text not null,
  min_stock integer not null check (min_stock >= 0),
  location text not null default '',
  description text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.movements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null,
  sku text not null,
  type text not null check (type in ('addition', 'removal')),
  kind text not null default 'receipt' check (kind in ('receipt', 'sale', 'return', 'adjustment_in', 'adjustment_out')),
  quantity integer not null check (quantity > 0),
  reason text not null,
  movement_date date not null,
  created_at timestamptz not null default now()
);

create unique index if not exists categories_user_name_idx
  on public.categories (user_id, lower(name));

create unique index if not exists products_user_sku_idx
  on public.products (user_id, lower(sku));

create index if not exists products_user_idx on public.products (user_id);
create index if not exists movements_user_idx on public.movements (user_id, movement_date desc);

alter table public.profiles add column if not exists setup_complete boolean not null default false;
alter table public.profiles add column if not exists low_stock_digest boolean not null default true;

alter table public.products add column if not exists unit_cost numeric(12, 2);
update public.products set unit_cost = unit_price where unit_cost is null;
alter table public.products alter column unit_cost set default 0;
alter table public.products alter column unit_cost set not null;
alter table public.products drop constraint if exists products_unit_cost_check;
alter table public.products add constraint products_unit_cost_check check (unit_cost >= 0);

alter table public.products add column if not exists location text;
update public.products set location = '' where location is null;
alter table public.products alter column location set default '';
alter table public.products alter column location set not null;

alter table public.movements add column if not exists kind text;
update public.movements
set kind = case when type = 'removal' then 'sale' else 'receipt' end
where kind is null;
alter table public.movements alter column kind set default 'receipt';
alter table public.movements drop constraint if exists movements_kind_check;
alter table public.movements add constraint movements_kind_check
  check (kind in ('receipt', 'sale', 'return', 'adjustment_in', 'adjustment_out'));

-- Row Level Security: the database itself rejects rows that belong to someone else.
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.movements enable row level security;

grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.categories to authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select, insert on public.movements to authenticated;
revoke update, delete on public.movements from authenticated, anon, public;

drop policy if exists profiles_select_own on public.profiles;
drop policy if exists profiles_insert_own on public.profiles;
drop policy if exists profiles_update_own on public.profiles;
drop policy if exists profiles_delete_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated using (user_id = auth.uid());
create policy profiles_insert_own on public.profiles for insert to authenticated with check (user_id = auth.uid());
create policy profiles_update_own on public.profiles for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy profiles_delete_own on public.profiles for delete to authenticated using (user_id = auth.uid());

drop policy if exists categories_select_own on public.categories;
drop policy if exists categories_insert_own on public.categories;
drop policy if exists categories_update_own on public.categories;
drop policy if exists categories_delete_own on public.categories;
create policy categories_select_own on public.categories for select to authenticated using (user_id = auth.uid());
create policy categories_insert_own on public.categories for insert to authenticated with check (user_id = auth.uid());
create policy categories_update_own on public.categories for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy categories_delete_own on public.categories for delete to authenticated using (user_id = auth.uid());

drop policy if exists products_select_own on public.products;
drop policy if exists products_insert_own on public.products;
drop policy if exists products_update_own on public.products;
drop policy if exists products_delete_own on public.products;
create policy products_select_own on public.products for select to authenticated using (user_id = auth.uid());
create policy products_insert_own on public.products for insert to authenticated with check (user_id = auth.uid());
create policy products_update_own on public.products for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy products_delete_own on public.products for delete to authenticated using (user_id = auth.uid());

drop policy if exists movements_select_own on public.movements;
drop policy if exists movements_insert_own on public.movements;
drop policy if exists movements_update_own on public.movements;
drop policy if exists movements_delete_own on public.movements;
create policy movements_select_own on public.movements for select to authenticated using (user_id = auth.uid());
create policy movements_insert_own on public.movements for insert to authenticated with check (user_id = auth.uid());
drop policy if exists movements_update_own on public.movements;
drop policy if exists movements_delete_own on public.movements;

-- One database step updates the quantity and writes the history together.
create or replace function public.record_stock_movement(
  p_product_id uuid,
  p_type text,
  p_quantity integer,
  p_date date,
  p_reason text,
  p_kind text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_next integer;
  v_movement public.movements%rowtype;
  v_kind text;
begin
  if p_type not in ('addition', 'removal') then
    raise exception 'Choose addition or removal.';
  end if;

  v_kind := coalesce(
    nullif(btrim(p_kind), ''),
    case when p_type = 'removal' then 'sale' else 'receipt' end
  );

  if v_kind not in ('receipt', 'sale', 'return', 'adjustment_in', 'adjustment_out') then
    raise exception 'Choose a valid movement kind.';
  end if;

  if (v_kind in ('receipt', 'return', 'adjustment_in') and p_type <> 'addition')
     or (v_kind in ('sale', 'adjustment_out') and p_type <> 'removal') then
    raise exception 'Movement kind does not match addition or removal.';
  end if;

  if p_quantity is null or p_quantity <= 0 then
    raise exception 'Enter a whole number greater than 0.';
  end if;

  if p_quantity > 1000000 then
    raise exception 'Enter a quantity of 1,000,000 or less.';
  end if;

  if p_reason is null or length(btrim(p_reason)) = 0 then
    raise exception 'Enter a reason for this movement.';
  end if;

  select * into v_product
  from public.products
  where id = p_product_id
    and user_id = auth.uid()
  for update;

  if not found then
    raise exception 'Choose a product.';
  end if;

  if p_type = 'removal' and p_quantity > v_product.quantity then
    if v_product.quantity = 0 then
      raise exception 'This product is already out of stock.';
    end if;
    raise exception 'Only % on hand. Enter % or less.', v_product.quantity, v_product.quantity;
  end if;

  v_next := case
    when p_type = 'addition' then v_product.quantity + p_quantity
    else v_product.quantity - p_quantity
  end;

  if v_next > 1000000 then
    raise exception 'That would put more than 1,000,000 on hand.';
  end if;

  perform set_config('stockflow.allow_quantity_change', 'on', true);
  perform set_config('stockflow.allow_movement', 'on', true);

  update public.products
  set quantity = v_next
  where id = v_product.id;

  insert into public.movements (product_id, product_name, sku, type, kind, quantity, reason, movement_date)
  values (v_product.id, v_product.name, v_product.sku, p_type, v_kind, p_quantity, btrim(p_reason), p_date)
  returning * into v_movement;

  return jsonb_build_object(
    'next_quantity', v_next,
    'product_name', v_product.name,
    'type', p_type,
    'kind', v_kind,
    'quantity', p_quantity,
    'movement_id', v_movement.id
  );
end;
$$;

revoke all on function public.record_stock_movement(uuid, text, integer, date, text) from public;
revoke all on function public.record_stock_movement(uuid, text, integer, date, text) from anon;
revoke all on function public.record_stock_movement(uuid, text, integer, date, text, text) from public;
revoke all on function public.record_stock_movement(uuid, text, integer, date, text, text) from anon;
grant execute on function public.record_stock_movement(uuid, text, integer, date, text, text) to authenticated;

-- Quantity changes and movement rows are allowed only while a trusted function
-- has set one of these transaction-local flags.
create or replace function public.guard_product_write()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in again.';
  end if;

  new.user_id := auth.uid();

  if tg_op = 'INSERT'
     and new.quantity <> 0
     and current_setting('stockflow.allow_quantity_change', true) is distinct from 'on' then
    raise exception 'Add opening stock with a stock movement.';
  end if;

  if tg_op = 'UPDATE'
     and new.quantity is distinct from old.quantity
     and current_setting('stockflow.allow_quantity_change', true) is distinct from 'on' then
    raise exception 'Change quantity with a stock movement.';
  end if;

  if not exists (
    select 1
    from public.categories
    where id = new.category_id
      and user_id = new.user_id
  ) then
    raise exception 'Choose a category from your account.';
  end if;

  return new;
end;
$$;

drop trigger if exists products_guard_write on public.products;
create trigger products_guard_write
before insert or update on public.products
for each row execute function public.guard_product_write();

create or replace function public.guard_movement_write()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    if current_setting('stockflow.allow_catalog_reset', true) = 'on' then
      return old;
    end if;
    raise exception 'Stock movements cannot be changed or deleted.';
  end if;

  if tg_op = 'UPDATE' then
    if new.product_id is null
       and old.product_id is not null
       and old.user_id is not distinct from new.user_id
       and old.product_name is not distinct from new.product_name
       and old.sku is not distinct from new.sku
       and old.type is not distinct from new.type
       and old.quantity is not distinct from new.quantity
       and old.reason is not distinct from new.reason
       and old.movement_date is not distinct from new.movement_date then
      return new;
    end if;
    raise exception 'Stock movements cannot be changed or deleted.';
  end if;

  if auth.uid() is null then
    raise exception 'Sign in again.';
  end if;

  if current_setting('stockflow.allow_movement', true) is distinct from 'on' then
    raise exception 'Record stock through a stock movement.';
  end if;

  new.user_id := auth.uid();

  if new.product_id is not null and not exists (
    select 1
    from public.products
    where id = new.product_id
      and user_id = new.user_id
  ) then
    raise exception 'Choose a product.';
  end if;

  return new;
end;
$$;

drop trigger if exists movements_guard_write on public.movements;
create trigger movements_guard_write
before insert or update or delete on public.movements
for each row execute function public.guard_movement_write();

create or replace function public.load_demo_catalog(p_payload jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  category jsonb;
  product jsonb;
  movement jsonb;
  v_category_id uuid;
  v_product_id uuid;
begin
  if uid is null then
    raise exception 'Sign in again.';
  end if;

  perform set_config('stockflow.allow_catalog_reset', 'on', true);
  perform set_config('stockflow.allow_quantity_change', 'on', true);
  perform set_config('stockflow.allow_movement', 'on', true);

  delete from public.movements where user_id = uid;
  delete from public.products where user_id = uid;
  delete from public.categories where user_id = uid;

  for category in
    select value from jsonb_array_elements(coalesce(p_payload -> 'categories', '[]'::jsonb))
  loop
    insert into public.categories (user_id, name, description)
    values (
      uid,
      left(btrim(category ->> 'name'), 40),
      left(coalesce(category ->> 'description', ''), 160)
    );
  end loop;

  for product in
    select value from jsonb_array_elements(coalesce(p_payload -> 'products', '[]'::jsonb))
  loop
    select id into v_category_id
    from public.categories
    where user_id = uid
      and lower(name) = lower(btrim(product ->> 'category_name'))
    limit 1;

    if v_category_id is null then
      raise exception 'Choose a category from your account.';
    end if;

    insert into public.products (
      user_id, category_id, name, sku, quantity, unit_cost, unit_price, supplier, min_stock, location, description
    )
    values (
      uid,
      v_category_id,
      left(btrim(product ->> 'name'), 80),
      left(btrim(product ->> 'sku'), 40),
      least(greatest(coalesce((product ->> 'quantity')::integer, 0), 0), 1000000),
      least(greatest(coalesce((product ->> 'unit_cost')::numeric, (product ->> 'unit_price')::numeric, 0), 0), 1000000),
      least(greatest(coalesce((product ->> 'unit_price')::numeric, 0), 0), 1000000),
      left(btrim(coalesce(product ->> 'supplier', '')), 80),
      least(greatest(coalesce((product ->> 'min_stock')::integer, 0), 0), 1000000),
      left(coalesce(product ->> 'location', ''), 80),
      left(coalesce(product ->> 'description', ''), 280)
    );
  end loop;

  for movement in
    select value from jsonb_array_elements(coalesce(p_payload -> 'movements', '[]'::jsonb))
  loop
    select id into v_product_id
    from public.products
    where user_id = uid
      and lower(sku) = lower(btrim(movement ->> 'sku'))
    limit 1;

    insert into public.movements (
      user_id, product_id, product_name, sku, type, kind, quantity, reason, movement_date, created_at
    )
    values (
      uid,
      v_product_id,
      left(btrim(coalesce(movement ->> 'product_name', '')), 80),
      left(btrim(coalesce(movement ->> 'sku', '')), 40),
      case when movement ->> 'type' = 'removal' then 'removal' else 'addition' end,
      case
        when movement ->> 'kind' in ('receipt', 'sale', 'return', 'adjustment_in', 'adjustment_out') then movement ->> 'kind'
        when movement ->> 'type' = 'removal' then 'sale'
        else 'receipt'
      end,
      least(greatest(coalesce((movement ->> 'quantity')::integer, 1), 1), 1000000),
      left(btrim(coalesce(movement ->> 'reason', '')), 160),
      coalesce((movement ->> 'movement_date')::date, current_date),
      coalesce((movement ->> 'created_at')::timestamptz, now())
    );
  end loop;
end;
$$;

revoke all on function public.load_demo_catalog(jsonb) from public;
revoke all on function public.load_demo_catalog(jsonb) from anon;
grant execute on function public.load_demo_catalog(jsonb) to authenticated;

create or replace function public.delete_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Sign in again.';
  end if;

  perform set_config('stockflow.allow_catalog_reset', 'on', true);

  delete from public.movements where user_id = uid;
  delete from public.products where user_id = uid;
  delete from public.categories where user_id = uid;
  delete from public.profiles where user_id = uid;
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_account() from public;
revoke all on function public.delete_account() from anon;
grant execute on function public.delete_account() to authenticated;
-- Team invites and roles (view / count / admin) on an owner's desk.
-- Safe to run again.

create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  member_id uuid references auth.users (id) on delete cascade,
  email text not null,
  role text not null check (role in ('admin', 'count', 'view')),
  status text not null default 'pending' check (status in ('pending', 'active')),
  invite_token text not null unique default encode(gen_random_bytes(16), 'hex'),
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);

create unique index if not exists team_members_owner_email_idx
  on public.team_members (owner_id, lower(email));

create unique index if not exists team_members_owner_member_idx
  on public.team_members (owner_id, member_id)
  where member_id is not null;

create index if not exists team_members_member_idx on public.team_members (member_id);
create index if not exists team_members_token_idx on public.team_members (invite_token);

alter table public.team_members enable row level security;

grant select, insert, update, delete on public.team_members to authenticated;

create or replace function public.desk_role(p_owner uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when auth.uid() is null then null
    when auth.uid() = p_owner then 'owner'
    else (
      select m.role
      from public.team_members m
      where m.owner_id = p_owner
        and m.member_id = auth.uid()
        and m.status = 'active'
      limit 1
    )
  end;
$$;

create or replace function public.can_read_desk(p_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.desk_role(p_owner) is not null;
$$;

create or replace function public.can_write_catalog(p_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.desk_role(p_owner) in ('owner', 'admin');
$$;

create or replace function public.can_write_movements(p_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.desk_role(p_owner) in ('owner', 'admin', 'count');
$$;

create or replace function public.can_manage_team(p_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.desk_role(p_owner) in ('owner', 'admin');
$$;

revoke all on function public.desk_role(uuid) from public;
revoke all on function public.can_read_desk(uuid) from public;
revoke all on function public.can_write_catalog(uuid) from public;
revoke all on function public.can_write_movements(uuid) from public;
revoke all on function public.can_manage_team(uuid) from public;
grant execute on function public.desk_role(uuid) to authenticated;
grant execute on function public.can_read_desk(uuid) to authenticated;
grant execute on function public.can_write_catalog(uuid) to authenticated;
grant execute on function public.can_write_movements(uuid) to authenticated;
grant execute on function public.can_manage_team(uuid) to authenticated;

drop policy if exists team_select on public.team_members;
drop policy if exists team_insert on public.team_members;
drop policy if exists team_update on public.team_members;
drop policy if exists team_delete on public.team_members;

create policy team_select on public.team_members
for select to authenticated
using (
  owner_id = auth.uid()
  or member_id = auth.uid()
  or public.can_manage_team(owner_id)
  or (status = 'pending' and lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')))
);

create policy team_insert on public.team_members
for insert to authenticated
with check (public.can_manage_team(owner_id) and owner_id is not null);

create policy team_update on public.team_members
for update to authenticated
using (
  public.can_manage_team(owner_id)
  or (status = 'pending' and lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')))
)
with check (
  public.can_manage_team(owner_id)
  or (member_id = auth.uid() and status = 'active')
);

create policy team_delete on public.team_members
for delete to authenticated
using (public.can_manage_team(owner_id) or member_id = auth.uid());

-- Profiles: owners keep full control; members can read the desk profile they joined.
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
for select to authenticated
using (user_id = auth.uid() or public.can_read_desk(user_id));

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
for update to authenticated
using (user_id = auth.uid() or public.can_write_catalog(user_id))
with check (user_id = auth.uid() or public.can_write_catalog(user_id));

drop policy if exists categories_select_own on public.categories;
drop policy if exists categories_insert_own on public.categories;
drop policy if exists categories_update_own on public.categories;
drop policy if exists categories_delete_own on public.categories;
create policy categories_select_own on public.categories
for select to authenticated using (public.can_read_desk(user_id));
create policy categories_insert_own on public.categories
for insert to authenticated with check (public.can_write_catalog(user_id));
create policy categories_update_own on public.categories
for update to authenticated using (public.can_write_catalog(user_id)) with check (public.can_write_catalog(user_id));
create policy categories_delete_own on public.categories
for delete to authenticated using (public.can_write_catalog(user_id));

drop policy if exists products_select_own on public.products;
drop policy if exists products_insert_own on public.products;
drop policy if exists products_update_own on public.products;
drop policy if exists products_delete_own on public.products;
create policy products_select_own on public.products
for select to authenticated using (public.can_read_desk(user_id));
create policy products_insert_own on public.products
for insert to authenticated with check (public.can_write_catalog(user_id));
create policy products_update_own on public.products
for update to authenticated using (public.can_write_catalog(user_id) or public.can_write_movements(user_id)) with check (public.can_write_catalog(user_id) or public.can_write_movements(user_id));
create policy products_delete_own on public.products
for delete to authenticated using (public.can_write_catalog(user_id));

drop policy if exists movements_select_own on public.movements;
drop policy if exists movements_insert_own on public.movements;
create policy movements_select_own on public.movements
for select to authenticated using (public.can_read_desk(user_id));
create policy movements_insert_own on public.movements
for insert to authenticated with check (public.can_write_movements(user_id));

create or replace function public.create_team_invite(p_owner_id uuid, p_email text, p_role text)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_email text := lower(btrim(p_email));
  v_role text := btrim(p_role);
  v_row public.team_members%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Sign in again.';
  end if;
  if not public.can_manage_team(p_owner_id) then
    raise exception 'Only desk admins can invite teammates.';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email address.';
  end if;
  if v_role not in ('admin', 'count', 'view') then
    raise exception 'Choose view, count, or admin.';
  end if;
  if v_email = lower(coalesce(auth.jwt() ->> 'email', '')) and p_owner_id = auth.uid() then
    raise exception 'You already own this desk.';
  end if;

  select * into v_row
  from public.team_members
  where owner_id = p_owner_id
    and lower(email) = v_email
  for update;

  if found then
    update public.team_members
    set role = v_role,
        status = 'pending',
        member_id = null,
        invite_token = encode(gen_random_bytes(16), 'hex'),
        accepted_at = null
    where id = v_row.id
    returning * into v_row;
  else
    insert into public.team_members (owner_id, email, role, status)
    values (p_owner_id, v_email, v_role, 'pending')
    returning * into v_row;
  end if;

  return jsonb_build_object(
    'id', v_row.id,
    'email', v_row.email,
    'role', v_row.role,
    'status', v_row.status,
    'invite_token', v_row.invite_token
  );
end;
$$;

create or replace function public.accept_team_invite(p_token text)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_row public.team_members%rowtype;
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if auth.uid() is null then
    raise exception 'Sign in again.';
  end if;
  if v_email = '' then
    raise exception 'Your account needs an email address.';
  end if;

  select * into v_row
  from public.team_members
  where invite_token = btrim(p_token)
  for update;

  if not found then
    raise exception 'That invite link is invalid.';
  end if;
  if v_row.status = 'active' and v_row.member_id = auth.uid() then
    return jsonb_build_object('ok', true, 'owner_id', v_row.owner_id, 'role', v_row.role);
  end if;
  if lower(v_row.email) <> v_email then
    raise exception 'Sign in with % to accept this invite.', v_row.email;
  end if;

  update public.team_members
  set member_id = auth.uid(),
      status = 'active',
      accepted_at = now()
  where id = v_row.id
  returning * into v_row;

  return jsonb_build_object('ok', true, 'owner_id', v_row.owner_id, 'role', v_row.role);
end;
$$;

revoke all on function public.create_team_invite(uuid, text, text) from public;
revoke all on function public.accept_team_invite(text) from public;
grant execute on function public.create_team_invite(uuid, text, text) to authenticated;
grant execute on function public.accept_team_invite(text) to authenticated;

create or replace function public.guard_product_write()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_role text;
begin
  if auth.uid() is null then
    raise exception 'Sign in again.';
  end if;

  if tg_op = 'INSERT' then
    if not public.can_write_catalog(new.user_id) then
      raise exception 'You do not have permission to change the catalog on this desk.';
    end if;
  end if;

  if tg_op = 'UPDATE' then
    v_role := public.desk_role(new.user_id);
    if v_role is null then
      raise exception 'You do not have access to this desk.';
    end if;
    if v_role = 'view' then
      raise exception 'View-only teammates cannot change stock.';
    end if;
    if v_role = 'count'
       and (
         new.category_id is distinct from old.category_id
         or new.name is distinct from old.name
         or new.sku is distinct from old.sku
         or new.unit_cost is distinct from old.unit_cost
         or new.unit_price is distinct from old.unit_price
         or new.supplier is distinct from old.supplier
         or new.min_stock is distinct from old.min_stock
         or new.location is distinct from old.location
         or new.description is distinct from old.description
         or new.user_id is distinct from old.user_id
       ) then
      raise exception 'Counters can only change quantity through a stock movement.';
    end if;
    if v_role = 'count'
       and new.quantity is distinct from old.quantity
       and current_setting('stockflow.allow_quantity_change', true) is distinct from 'on' then
      raise exception 'Change quantity with a stock movement.';
    end if;
  end if;

  if new.user_id is null then
    new.user_id := auth.uid();
  end if;

  if tg_op = 'INSERT'
     and new.quantity <> 0
     and current_setting('stockflow.allow_quantity_change', true) is distinct from 'on' then
    raise exception 'Add opening stock with a stock movement.';
  end if;

  if tg_op = 'UPDATE'
     and new.quantity is distinct from old.quantity
     and current_setting('stockflow.allow_quantity_change', true) is distinct from 'on'
     and public.desk_role(new.user_id) in ('owner', 'admin') then
    raise exception 'Change quantity with a stock movement.';
  end if;

  if not exists (
    select 1
    from public.categories
    where id = new.category_id
      and user_id = new.user_id
  ) then
    raise exception 'Choose a category from your account.';
  end if;

  return new;
end;
$$;

create or replace function public.record_stock_movement(
  p_product_id uuid,
  p_type text,
  p_quantity integer,
  p_date date,
  p_reason text,
  p_kind text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_next integer;
  v_movement public.movements%rowtype;
  v_kind text;
begin
  if p_type not in ('addition', 'removal') then
    raise exception 'Choose addition or removal.';
  end if;

  v_kind := coalesce(
    nullif(btrim(p_kind), ''),
    case when p_type = 'removal' then 'sale' else 'receipt' end
  );

  if v_kind not in ('receipt', 'sale', 'return', 'adjustment_in', 'adjustment_out') then
    raise exception 'Choose a valid movement kind.';
  end if;

  if (v_kind in ('receipt', 'return', 'adjustment_in') and p_type <> 'addition')
     or (v_kind in ('sale', 'adjustment_out') and p_type <> 'removal') then
    raise exception 'Movement kind does not match addition or removal.';
  end if;

  if p_quantity is null or p_quantity <= 0 then
    raise exception 'Enter a whole number greater than 0.';
  end if;

  if p_quantity > 1000000 then
    raise exception 'Enter a quantity of 1,000,000 or less.';
  end if;

  if p_reason is null or length(btrim(p_reason)) = 0 then
    raise exception 'Enter a reason for this movement.';
  end if;

  select * into v_product
  from public.products
  where id = p_product_id
  for update;

  if not found then
    raise exception 'Choose a product.';
  end if;

  if not public.can_write_movements(v_product.user_id) then
    raise exception 'You do not have permission to record stock on this desk.';
  end if;

  if p_type = 'removal' and p_quantity > v_product.quantity then
    if v_product.quantity = 0 then
      raise exception 'This product is already out of stock.';
    end if;
    raise exception 'Only % on hand. Enter % or less.', v_product.quantity, v_product.quantity;
  end if;

  v_next := case
    when p_type = 'addition' then v_product.quantity + p_quantity
    else v_product.quantity - p_quantity
  end;

  if v_next > 1000000 then
    raise exception 'That would put more than 1,000,000 on hand.';
  end if;

  perform set_config('stockflow.allow_quantity_change', 'on', true);
  perform set_config('stockflow.allow_movement', 'on', true);

  update public.products
  set quantity = v_next
  where id = v_product.id;

  insert into public.movements (user_id, product_id, product_name, sku, type, kind, quantity, reason, movement_date)
  values (v_product.user_id, v_product.id, v_product.name, v_product.sku, p_type, v_kind, p_quantity, btrim(p_reason), p_date)
  returning * into v_movement;

  return jsonb_build_object(
    'next_quantity', v_next,
    'product_name', v_product.name,
    'type', p_type,
    'kind', v_kind,
    'quantity', p_quantity,
    'movement_id', v_movement.id
  );
end;
$$;


