-- Cost vs sell price: book value uses unit_cost, mark uses unit_price.
-- Safe to run again.

alter table public.products add column if not exists unit_cost numeric(12, 2);
update public.products set unit_cost = unit_price where unit_cost is null;
alter table public.products alter column unit_cost set default 0;
alter table public.products alter column unit_cost set not null;
alter table public.products drop constraint if exists products_unit_cost_check;
alter table public.products add constraint products_unit_cost_check check (unit_cost >= 0);
