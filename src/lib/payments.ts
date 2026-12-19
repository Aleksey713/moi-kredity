import type { Product } from '../types'

const DAYS_IN_YEAR = 365

/** Количество календарных дней между двумя датами (YYYY-MM-DD). */
export function daysBetween(a: string, b: string): number {
  const ms = new Date(b + 'T00:00:00').getTime() - new Date(a + 'T00:00:00').getTime()
  return Math.round(ms / 86400000)
}

/**
 * Начисления процентов идёт по стандартной модели кредита:
 * проценты = остаток × годовая ставка / 100 × дни / 365.
 *
 * @param balance      остаток долга на дату платежа
 * @param ratePct      годовая ставка, %
 * @param fromDate     начало периода (предыдущая дата платежа по графику)
 * @param toDate       конец периода (текущая дата платежа по графику)
 */
export function computeInterest(balance: number, ratePct: number, fromDate: string, toDate: string): number {
  const days = Math.max(0, daysBetween(fromDate, toDate))
  return round2((balance * (ratePct / 100) * days) / DAYS_IN_YEAR)
}

/**
 * Разбивает внесённый платёж на проценты и основной долг.
 * Из суммы сначала гасятся проценты, остаток суммы уменьшает основной долг.
 */
export function splitPayment(
  amount: number,
  interest: number,
): { interest: number; principal: number } {
  const i = round2(Math.min(amount, Math.max(0, interest)))
  const p = round2(amount - i)
  return { interest: i, principal: p }
}

/** Остаток после платежа = остаток до - основной долг. */
export function balanceAfter(balanceBefore: number, principal: number): number {
  return round2(Math.max(0, balanceBefore - principal))
}

/** Автоначисление процентов к очередной дате платежа по графику (передача в форму добавления платежа). */
export function interestForPeriod(product: Product, paymentDate: string): number {
  if (!product.payment_date) return 0
  return computeInterest(product.balance, product.rate, product.payment_date, paymentDate)
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

/** Годовой процент к дням для аннуитета (справочно). */
export function monthlyRate(ratePct: number): number {
  return ratePct / 100 / 12
}