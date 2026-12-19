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

-- Атомарная запись платежа с СЕРВЕРНЫМ расчётом:
-- вставка платежа и обновление остатка выполняются в одной транзакции.
-- Проценты и основной долг считаются на стороне БД (единый источник истины):
--   кредит: проценты = остаток × ставка/100 × дни / 365; основной долг = сумма − проценты;
--           остаток после = остаток до − основной долг (не ниже 0).
--   карта: банк уже списал проценты, баланс задаёт пользователь; проценты = 0,
--          основной долг = сумма, остаток после = введённый баланс.
-- Клиент передаёт только product_id, дату, сумму и баланс до платежа.
create or replace function public.record_payment(
  p_product_id uuid,
  p_payment_date date,
  p_amount numeric,
  p_balance_before numeric
) returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_product record;
  v_interest numeric := 0;
  v_principal numeric := round(p_amount, 2);
  v_balance_after numeric;
  v_payment_id uuid;
  v_days int;
begin
  if auth.uid() is null then
    raise exception 'Доступ запрещён';
  end if;

  select * into v_product from public.products where id = p_product_id;
  if v_product is null or v_product.user_id <> auth.uid() then
    raise exception 'Доступ запрещён';
  end if;

  if v_product.type = 'credit' then
    v_days := greatest(0, p_payment_date - coalesce(v_product.payment_date, v_product.open_date));
    v_interest := round((p_balance_before * (v_product.rate / 100.0) * v_days) / 365.0, 2);
    if v_interest > p_amount then
      v_interest := round(p_amount, 2);
    end if;
    v_principal := round(p_amount - v_interest, 2);
    v_balance_after := round(greatest(0, p_balance_before - v_principal), 2);
  else
    -- карта: баланс пользователь указывает после списания банком процентов
    v_balance_after := round(p_balance_before, 2);
  end if;

  insert into public.payments (product_id, payment_date, amount, balance_before, principal, interest, balance_after)
  values (p_product_id, p_payment_date, round(p_amount, 2), round(p_balance_before, 2),
          v_principal, v_interest, v_balance_after)
  returning id into v_payment_id;

  update public.products
  set balance = v_balance_after
  where id = p_product_id;

  return v_payment_id;
end $$;

revoke all on function public.record_payment(uuid, date, numeric, numeric) from public, anon;
grant execute on function public.record_payment(uuid, date, numeric, numeric) to authenticated;