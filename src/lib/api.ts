import { supabase } from './supabase'
import type { Payment, Product } from '../types'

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

export async function deleteProduct(id: string): Promise<void> {
  const { error } = await supabase.from('products').delete().eq('id', id)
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

export async function fetchAllPayments(): Promise<Payment[]> {
  const { data, error } = await supabase.from('payments').select('*')
  if (error) throw error
  return (data ?? []) as Payment[]
}

/**
 * Сохраняет платёж атомарно через серверную функцию record_payment:
 * вставка платежа, начисление процентов и обновление остатка выполняются
 * в одной транзакции на стороне БД (единый источник истины).
 * Клиент передаёт только id продукта, дату, сумму и баланс до платежа —
 * проценты и основной долг считает сама функция record_payment.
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

  const { data: paymentId, error } = await supabase.rpc('record_payment', {
    p_product_id: product.id,
    p_payment_date: paymentDate,
    p_amount: amount,
    p_balance_before: balanceInput,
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