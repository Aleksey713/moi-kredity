-- Схема БД для приложения "Мои кредиты" (Supabase)
-- Поставьте в RLS: включить для обоих таблиц, политики для аутентифицированных пользователей по user_id.

create extension if not exists "pgcrypto";

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  type text not null check (type in ('credit', 'card')),
  bank text not null,
  "limit" numeric(14,2) not null default 0,
  balance numeric(14,2) not null default 0,
  rate numeric(5,2) not null default 0,
  term_months int,                          -- срок по графику, мес
  monthly_payment numeric(14,2) not null default 0, -- ежемесячный платёж, ₽/мес
  open_date date not null,
  close_date date,
  payment_date date,                        -- дата платежа по графику
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.products enable row level security;

create policy "own products" on public.products
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  payment_date date not null,
  amount numeric(14,2) not null,
  balance_before numeric(14,2) not null,
  principal numeric(14,2) not null,
  interest numeric(14,2) not null,
  balance_after numeric(14,2) not null,
  created_at timestamptz not null default now()
);

alter table public.payments enable row level security;

create policy "own payments" on public.payments
  for all using (
    exists (select 1 from public.products p where p.id = payments.product_id and p.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.products p where p.id = payments.product_id and p.user_id = auth.uid())
  );

create index if not exists idx_payments_product on public.payments(product_id, payment_date);

-- Триггер для updated_at
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create or replace trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

-- Атомарная запись платежа: вставка платежа и обновление остатка продукта
-- выполняются в одной транзакции (либо обе операции применены, либо ни одна).
create or replace function public.record_payment(
  p_product_id uuid,
  p_payment_date date,
  p_amount numeric,
  p_balance_before numeric,
  p_principal numeric,
  p_interest numeric,
  p_balance_after numeric
) returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_payment_id uuid;
  v_owner uuid;
begin
  -- Проверяем, что продукт принадлежит текущему пользователю (безопасность RLS-обхода в security definer).
  select user_id into v_owner from public.products where id = p_product_id;
  if v_owner is null or v_owner <> auth.uid() then
    raise exception 'Доступ запрещён';
  end if;

  insert into public.payments (product_id, payment_date, amount, balance_before, principal, interest, balance_after)
  values (p_product_id, p_payment_date, p_amount, p_balance_before, p_principal, p_interest, p_balance_after)
  returning id into v_payment_id;

  update public.products
  set balance = p_balance_after
  where id = p_product_id;

  return v_payment_id;
end $$;

revoke all on function public.record_payment(uuid, date, numeric, numeric, numeric, numeric, numeric) from public;
grant execute on function public.record_payment(uuid, date, numeric, numeric, numeric, numeric, numeric) to authenticated;