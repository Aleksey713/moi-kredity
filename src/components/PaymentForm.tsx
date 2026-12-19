import { useMemo, useState } from 'react'
import type { Product } from '../types'
import { computeInterest, splitPayment } from '../lib/payments'
import { money, todayISO } from '../lib/format'

const s: Record<string, React.CSSProperties> = {
  form: {
    border: '1px solid #e8e8e8',
    borderRadius: 10,
    padding: 16,
    marginBottom: 16,
    background: '#fbfbfb',
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  field: { display: 'flex', flexDirection: 'column', gap: 4 },
  label: { fontSize: 12, color: '#666' },
  input: { padding: '8px 10px', borderRadius: 6, border: '1px solid #d9d9d9', fontSize: 14 },
  inputReadonly: {
    padding: '8px 10px',
    borderRadius: 6,
    border: '1px solid #e8e8e8',
    fontSize: 14,
    background: '#f0f0f0',
    color: '#555',
  },
  preview: {
    background: '#fff',
    border: '1px solid #eee',
    borderRadius: 8,
    padding: 10,
    fontSize: 13,
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  actions: { display: 'flex', gap: 8, justifyContent: 'flex-end' },
  btn: { padding: '9px 14px', borderRadius: 6, border: 'none', cursor: 'pointer', fontWeight: 600 },
  primary: { background: '#1677ff', color: '#fff' },
  ghost: { background: 'transparent', border: '1px solid #d9d9d9', color: '#555' },
  error: { color: '#cf1322', fontSize: 13 },
  hint: { fontSize: 12, color: '#999' },
}

export function PaymentForm({
  product,
  onSave,
  onCancel,
}: {
  product: Product
  onSave: (date: string, amount: number, balanceInput: number) => Promise<void>
  onCancel: () => void
}) {
  const [date, setDate] = useState(todayISO())
  const [amount, setAmount] = useState('')
  // Текущий баланс карты (долг по карте) после списания процентов банком; для кредита — остаток долга.
  const [cardBalance, setCardBalance] = useState(String(product.balance))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const isCard = product.type === 'card'
  const fromDate = useMemo(() => product.payment_date ?? product.open_date, [product])

  // Для карты проценты не считаются: банк списал их сам, баланс задаётся пользователем.
  const interest = useMemo(() => {
    if (isCard) return 0
    const d = Number(cardBalance)
    if (!Number.isFinite(d) || d <= 0 || !fromDate || !date) return 0
    return computeInterest(d, product.rate, fromDate, date)
  }, [isCard, cardBalance, product.rate, fromDate, date])

  const split = useMemo(() => {
    const a = Number(amount)
    if (!Number.isFinite(a) || a <= 0) return null
    return splitPayment(a, interest)
  }, [amount, interest])

  // Баланс после платежа по карте = введённый пользователем баланс (банк уже списал проценты).
  const cardAfter = useMemo(() => {
    if (!isCard) return null
    const b = Number(cardBalance)
    if (!Number.isFinite(b)) return null
    return b
  }, [isCard, cardBalance])

  // «Остаток до платежа» для карты = Лимит − Текущий баланс (отображается, не используется для расчёта).
  const remainingBefore = isCard
    ? Math.max(0, product.limit - (Number.isFinite(Number(cardBalance)) ? Number(cardBalance) : 0))
    : 0

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const a = Number(amount)
    const b = Number(cardBalance)
    if (!date) return setError('Укажите дату платежа')
    if (!Number.isFinite(a) || a <= 0) return setError('Укажите сумму платежа')
    if (!Number.isFinite(b) || b < 0) return setError(isCard ? 'Некорректный текущий баланс' : 'Некорректный остаток')
    setSaving(true)
    try {
      await onSave(date, a, b)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка сохранения платежа')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} style={s.form}>
      <div style={s.field}>
        <label style={s.label}>Дата платежа</label>
        <input style={s.input} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>

      <div style={s.field}>
        <label style={s.label}>Сумма (₽)</label>
        <input style={s.input} type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
      </div>

      {isCard ? (
        <>
          <div style={s.field}>
            <label style={s.label}>Текущий баланс Карты (₽)</label>
            <input
              style={s.input}
              type="number"
              step="0.01"
              min="0"
              value={cardBalance}
              onChange={(e) => setCardBalance(e.target.value)}
            />
            <span style={s.hint}>Укажите фактический долг по карте после того, как банк списал проценты. Сохраняется в БД.</span>
          </div>

          <div style={s.field}>
            <label style={s.label}>Остаток до платежа (₽)</label>
            <input style={s.inputReadonly} type="text" value={money(remainingBefore)} readOnly />
            <span style={s.hint}>Рассчитывается автоматически: Лимит − Текущий баланс.</span>
          </div>
        </>
      ) : (
        <div style={s.field}>
          <label style={s.label}>Остаток до платежа (₽)</label>
          <input style={s.input} type="number" step="0.01" min="0" value={cardBalance} onChange={(e) => setCardBalance(e.target.value)} />
          <span style={s.hint}>По умолчанию подтягивается из БД, можно скорректировать (используется для расчёта процентов).</span>
        </div>
      )}

      {isCard ? (
        cardAfter !== null && (
          <div style={s.preview}>
            <span>Баланс после платежа: <b>{money(cardAfter)}</b></span>
            <span style={s.hint}>Баланс карты = фактический долг после списания процентов банком (указывается пользователем).</span>
          </div>
        )
      ) : (
        fromDate && interest > 0 && (
          <div style={s.preview}>
            <span>Период начисления: {fromDate} → {date}</span>
            <span>Проценты: <b>{money(interest)}</b></span>
            {split ? (
              <>
                <span>Основной долг (пойдёт на уменьшение остатка): <b>{money(split.principal)}</b></span>
                <span>Остаток после платежа: <b>{money(Math.max(0, Number(cardBalance) - split.principal))}</b></span>
              </>
            ) : (
              <span style={s.hint}>Введите сумму платежа для расчёта распределения.</span>
            )}
          </div>
        )
      )}

      {error && <div style={s.error}>{error}</div>}

      <div style={s.actions}>
        <button type="button" onClick={onCancel} style={{ ...s.btn, ...s.ghost }}>Отмена</button>
        <button type="submit" disabled={saving} style={{ ...s.btn, ...s.primary }}>
          {saving ? 'Сохранение…' : 'Сохранить платёж'}
        </button>
      </div>
    </form>
  )
}