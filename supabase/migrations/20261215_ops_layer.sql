-- Typed movements, product locations, low-stock digest preference.
-- Safe to run again.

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

alter table public.profiles add column if not exists low_stock_digest boolean not null default true;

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

revoke all on function public.record_stock_movement(uuid, text, integer, date, text, text) from public;
revoke all on function public.record_stock_movement(uuid, text, integer, date, text, text) from anon;
grant execute on function public.record_stock_movement(uuid, text, integer, date, text, text) to authenticated;
