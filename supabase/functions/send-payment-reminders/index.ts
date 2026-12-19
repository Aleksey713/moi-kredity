// Supabase Edge Function: напоминания о дате платежа по email.
// Деплой: supabase functions deploy send-payment-reminders
// Секреты: supabase secrets set RESEND_API_KEY=... REMINDER_FROM="Мои кредиты <reminders@ваш-домен>"
// Расписание: см. supabase/cron.sql (pg_cron + pg_net) или Supabase Dashboard → Cron.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const MSK_OFFSET_MS = 3 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY') ?? ''
const REMINDER_FROM = Deno.env.get('REMINDER_FROM') ?? 'Мои кредиты <onboarding@resend.dev>'
const REMINDER_DAYS = Number(Deno.env.get('REMINDER_DAYS') ?? '3')

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function todayMSK(): Date {
  const now = new Date(Date.now() + MSK_OFFSET_MS)
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
}

/** Сколько дней до ближайшего платежа (дата платежа хранит день месяца; прошедшая дата переносится на следующий месяц). */
function daysUntilNextPayment(paymentDate: string, today: Date): number | null {
  const [y, m, d] = paymentDate.slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return null
  let target = new Date(Date.UTC(y, m - 1, d))
  while (target.getTime() < today.getTime()) {
    const year = target.getUTCFullYear()
    const month = target.getUTCMonth() + 1
    const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
    target = new Date(Date.UTC(year, month, Math.min(d, lastDay)))
  }
  return Math.round((target.getTime() - today.getTime()) / DAY_MS)
}

function fmtMoney(n: number): string {
  return new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + ' ₽'
}

function fmtDate(d: Date): string {
  return `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${d.getUTCFullYear()}`
}

interface ProductRow {
  id: string
  user_id: string
  type: string
  bank: string
  limit: number
  balance: number
  payment_date: string
  monthly_payment: number
}

function debtOf(p: ProductRow): number {
  return p.type === 'card' ? p.limit - p.balance : p.balance
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })

    const today = todayMSK()

    const { data: products, error } = await supabase
      .from('products')
      .select('id, user_id, type, bank, limit, balance, payment_date, monthly_payment')
      .not('payment_date', 'is', null)

    if (error) throw error

    const due = (products as ProductRow[] | null ?? [])
      .filter((p) => debtOf(p) > 0.005)
      .map((p) => ({ p, days: daysUntilNextPayment(p.payment_date, today) }))
      .filter((x): x is { p: ProductRow; days: number } => x.days !== null && x.days >= 0 && x.days <= REMINDER_DAYS)

    // Группируем по пользователю.
    const byUser = new Map<string, { p: ProductRow; days: number }[]>()
    for (const item of due) {
      const list = byUser.get(item.p.user_id) ?? []
      list.push(item)
      byUser.set(item.p.user_id, list)
    }

    const sent: Array<{ to: string; subject: string; products: number }> = []
    const errors: Array<{ user_id: string; error: string }> = []

    for (const [userId, items] of byUser) {
      const { data: userData, error: userError } = await supabase.auth.admin.getUserById(userId)
      const email = userData?.user?.email
      if (userError || !email) {
        errors.push({ user_id: userId, error: userError?.message ?? 'нет email' })
        continue
      }

      const lines = items
        .map(({ p, days }) => {
          const when = days === 0 ? 'сегодня' : days === 1 ? 'завтра' : `через ${days} дн.`
          const parts = [`${p.bank} (${p.type === 'card' ? 'кредитная карта' : 'кредит'}) — платёж ${when}`]
          if (p.monthly_payment > 0) parts.push(`сумма: ${fmtMoney(p.monthly_payment)}`)
          if (debtOf(p) > 0) parts.push(`остаток долга: ${fmtMoney(debtOf(p))}`)
          return '• ' + parts.join(', ')
        })
        .join('\n')

      const subject = `Напоминание о платеже: ${items.length === 1 ? items[0].p.bank : items.length + ' продукта'}`

      if (!RESEND_API_KEY) {
        // Без ключа — режим проверки: ничего не отправляем, возвращаем список.
        sent.push({ to: email, subject: `${subject} (dry-run)`, products: items.length })
        continue
      }

      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: REMINDER_FROM,
          to: [email],
          subject,
          text: `Здравствуйте!\n\nНапоминаем о предстоящих платежах (${fmtDate(today)}):\n\n${lines}\n\n— Мои кредиты`,
        }),
      })
      if (!res.ok) {
        errors.push({ user_id: userId, error: `Resend ${res.status}: ${await res.text()}` })
        continue
      }
      sent.push({ to: email, subject, products: items.length })
    }

    return new Response(
      JSON.stringify({
        ok: true,
        date: fmtDate(today),
        reminderDays: REMINDER_DAYS,
        dryRun: !RESEND_API_KEY,
        checked: products?.length ?? 0,
        due: due.length,
        emails: sent,
        errors,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  } catch (e) {
    return new Response(
      JSON.stringify({ ok: false, error: e instanceof Error ? e.message : String(e) }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }
})
