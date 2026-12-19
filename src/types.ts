export type ProductType = 'credit' | 'card'

/** Строка таблицы products в Supabase (snake_case, как в БД). */
export interface Product {
  id: string
  type: ProductType
  bank: string
  limit: number          // лимит / сумма кредита
  balance: number        // остаток долга на текущий момент
  rate: number           // годовая ставка, %
  term_months: number | null // срок по графику, мес
  monthly_payment: number // ежемесячный платёж, ₽/мес
  open_date: string      // дата открытия
  close_date: string | null // дата закрытия
  payment_date: string | null // дата платежа по графику (YYYY-MM-DD, день месяца)
  created_at?: string
}

/** Строка таблицы payments в Supabase. */
export interface Payment {
  id?: string
  product_id: string
  payment_date: string   // дата платежа
  amount: number         // внесённая сумма
  balance_before: number // остаток долга до платежа
  principal: number      // сколько пошло на основной долг
  interest: number       // сколько пошло на проценты
  balance_after: number  // остаток после платежа
  created_at?: string
}