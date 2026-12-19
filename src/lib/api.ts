import { supabase } from './supabase'
import type { Payment, Product } from '../types'
import { balanceAfter, computeInterest, splitPayment } from './payments'

export async function fetchProducts(): Promise<Product[]> {
  const { data, error } = await supabase.from('products').select('*').order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as Product[]
}

export async function createProduct(input: Omit<Product, 'id' | 'created_at'>): Promise<Product> {
  const { data, error } = await supabase.from('products').insert(input).select().single()
  if (error) throw error
  return data as Product
}

export async function updateProduct(id: string, patch: Partial<Product>): Promise<void> {
  const { error } = await supabase.from('products').update(patch).eq('id', id)
  if (error) throw error
}

export async function fetchPayments(productId: string): Promise<Payment[]> {
  const { data, error } = await supabase
    .from('payments')
    .select('*')
    .eq('product_id', productId)
    .order('payment_date', { ascending: true })
  if (error) throw error
  return (data ?? []) as Payment[]
}

/**
 * Сохраняет платёж атомарно через серверную функцию record_payment:
 * вставка платежа и обновление остатка продукта выполняются в одной транзакции.
 *
 * Для кредита: проценты начисляются за период и вычитаются из суммы платежа,
 * остаток долга = баланс до платежа − основной долг.
 * Проценты = баланс × ставка × дни(от даты по графику до даты платежа) / 365.
 *
 * Для кредитной карты: проценты и основной долг не рассчитываются — банк уже списал их сам.
 * Баланс задаётся пользователем после списания банком процентов, поэтому вся сумма платежа
 * идёт в основной долг и уменьшает баланс: баланс после = баланс до − сумма платежа.
 */
export interface SavePaymentResult {
  payment: Payment
  product: Product
  stale: boolean
}

export async function savePayment(
  product: Product,
  paymentDate: string,
  amountInput: number,
  balanceInput: number, // для кредита — остаток долга; для карты — «Текущий баланс Карты»
): Promise<SavePaymentResult> {
  const amount = Math.round(amountInput * 100) / 100
  let principal: number
  let interestPaid: number
  let balance: number

  if (product.type === 'card') {
    // Для карт банк списал проценты сам, а баланс пользователь указывает уже после этого
    // (фактический долг по карте). Сумма платежа из баланса не вычитается — сохраняем его как есть.
    principal = amount
    interestPaid = 0
    balance = balanceInput
  } else {
    const fromDate = product.payment_date ?? product.open_date
    const interest = computeInterest(balanceInput, product.rate, fromDate, paymentDate)
    const split = splitPayment(amount, interest)
    principal = split.principal
    interestPaid = split.interest
    balance = balanceAfter(balanceInput, principal)
  }

  const { data: paymentId, error } = await supabase.rpc('record_payment', {
    p_product_id: product.id,
    p_payment_date: paymentDate,
    p_amount: amount,
    p_balance_before: balanceInput,
    p_principal: principal,
    p_interest: interestPaid,
    p_balance_after: balance,
  })
  if (error) throw error

  // После атомарной записи возвращаем актуальные данные.
  const [saved, updated] = await Promise.all([
    supabase.from('payments').select('*').eq('id', paymentId).single(),
    supabase.from('products').select('*').eq('id', product.id).single(),
  ])
  if (saved.error) throw saved.error
  if (updated.error) throw updated.error

  return { payment: saved.data as Payment, product: updated.data as Product, stale: false }
}