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
