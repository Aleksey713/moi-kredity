export function money(n: number, currency = '₽'): string {
  const formatted = new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(n) ? n : 0)
  return `${formatted} ${currency}`
}

export function fmtDate(d: string | null | undefined): string {
  if (!d) return '—'
  const [y, m, day] = d.split('T')[0].split('-')
  return day && m && y ? `${day}.${m}.${y}` : d
}

export function todayISO(): string {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/** Доступный по карте лимит = установленный лимит − текущий долг. */
export function availableLimit(limit: number, balance: number): number {
  return Math.max(0, limit - balance)
}

/** Признак «погашен»: кредит — остаток ≈ 0; карта — задолженность (лимит − баланс) ≈ 0. */
export function isPaidOff(p: { type: string; limit: number; balance: number }): boolean {
  const debt = p.type === 'card' ? p.limit - p.balance : p.balance
  return debt <= 0.005
}

/**
 * Возвращает дату (ISO, без времени) со сдвигом на указанное число месяцев.
 * @param dateISO дата в формате YYYY-MM-DD
 * @param months число месяцев (может быть отрицательным)
 */
export function addMonths(dateISO: string, months: number): string {
  if (!dateISO || !Number.isFinite(months)) return dateISO
  const [y, m, d] = dateISO.split('-').map(Number)
  if (!y || !m || !d) return dateISO
  const dt = new Date(y, m - 1, 1)
  dt.setMonth(dt.getMonth() + months)
  dt.setDate(Math.min(d, daysInMonth(dt.getFullYear(), dt.getMonth() + 1)))
  const yy = dt.getFullYear()
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const dd = String(dt.getDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}