import { useState } from 'react'
import type { Product, ProductType } from '../types'
import { createProduct } from '../lib/api'
import { todayISO, addMonths } from '../lib/format'

const fieldStyles: Record<string, React.CSSProperties> = {
  form: {
    border: '1px solid #e8e8e8',
    borderRadius: 10,
    padding: 18,
    marginBottom: 16,
    background: '#fbfbfb',
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
    gap: 12,
  },
  field: { display: 'flex', flexDirection: 'column', gap: 4 },
  label: { fontSize: 12, color: '#666' },
  input: {
    padding: '8px 10px',
    borderRadius: 6,
    border: '1px solid #d9d9d9',
    fontSize: 14,
  },
  actions: { gridColumn: '1 / -1', display: 'flex', gap: 8, justifyContent: 'flex-end' },
  btn: {
    padding: '9px 14px',
    borderRadius: 6,
    border: 'none',
    cursor: 'pointer',
    fontWeight: 600,
  },
  primary: { background: '#1677ff', color: '#fff' },
  ghost: { background: 'transparent', border: '1px solid #d9d9d9', color: '#555' },
  error: { gridColumn: '1 / -1', color: '#cf1322', fontSize: 13 },
}

export function AddProductForm({ onCreated }: { onCreated: (p: Product) => void }) {
  const [form, setForm] = useState({
    type: 'credit' as ProductType,
    bank: '',
    limit: '',
    balance: '',
    rate: '',
    term_months: '',
    monthly_payment: '',
    open_date: todayISO(),
    close_date: '',
    payment_date: '',
  })
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  // Автопересчёт даты закрытия = срок + дата открытия.
  const recalcCloseDate = (
    nextTerm: string,
    nextOpenDate: string,
  ) => {
    const months = Number(nextTerm)
    if (Number.isFinite(months) && months > 0 && nextOpenDate) {
      return addMonths(nextOpenDate, months)
    }
    return ''
  }

  const handleTermChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setForm((f) => {
      const openDate = f.open_date || todayISO()
      return {
        ...f,
        term_months: value,
        close_date: recalcCloseDate(value, openDate),
      }
    })
  }

  const handleOpenDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setForm((f) => {
      const months = f.term_months
      return {
        ...f,
        open_date: value,
        close_date: months && Number(months) > 0 ? recalcCloseDate(months, value) : '',
      }
    })
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const limit = Number(form.limit)
    if (!form.bank.trim()) return setError('Укажите банк')
    if (!limit || limit <= 0) return setError('Укажите лимит')
    const balance = form.balance === '' ? limit : Number(form.balance)
    if (Number.isNaN(balance) || balance < 0) return setError('Некорректный остаток')

    setSaving(true)
    try {
      const p = await createProduct({
        type: form.type,
        bank: form.bank.trim(),
        limit,
        balance,
        rate: form.rate === '' ? 0 : Number(form.rate),
        term_months: form.term_months === '' ? null : Number(form.term_months),
        monthly_payment: form.monthly_payment === '' ? 0 : Number(form.monthly_payment),
        open_date: form.open_date || todayISO(),
        close_date: form.close_date || null,
        payment_date: form.payment_date || null,
      })
      onCreated(p)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка сохранения')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} style={fieldStyles.form}>
      <div style={fieldStyles.field}>
        <label style={fieldStyles.label}>Тип</label>
        <select style={fieldStyles.input} value={form.type} onChange={set('type')}>
          <option value="credit">Кредит</option>
          <option value="card">Кредитная карта</option>
        </select>
      </div>

      <div style={fieldStyles.field}>
        <label style={fieldStyles.label}>Банк</label>
        <input style={fieldStyles.input} value={form.bank} onChange={set('bank')} placeholder="Сбербанк" />
      </div>

      <div style={fieldStyles.field}>
        <label style={fieldStyles.label}>Лимит (₽)</label>
        <input style={fieldStyles.input} type="number" step="0.01" min="0" value={form.limit} onChange={set('limit')} />
      </div>

      <div style={fieldStyles.field}>
        <label style={fieldStyles.label}>Остаток (₽)</label>
        <input style={fieldStyles.input} type="number" step="0.01" min="0" value={form.balance} onChange={set('balance')} placeholder={form.limit || 'Совпадает с лимитом'} />
      </div>

      <div style={fieldStyles.field}>
        <label style={fieldStyles.label}>Ставка, % годовых</label>
        <input style={fieldStyles.input} type="number" step="0.01" min="0" value={form.rate} onChange={set('rate')} />
      </div>

      <div style={fieldStyles.field}>
        <label style={fieldStyles.label}>Срок (мес)</label>
        <input style={fieldStyles.input} type="number" min="1" value={form.term_months} onChange={handleTermChange} />
      </div>

      <div style={fieldStyles.field}>
        <label style={fieldStyles.label}>Ежемесячный платёж (₽)</label>
        <input style={fieldStyles.input} type="number" step="0.01" min="0" value={form.monthly_payment} onChange={set('monthly_payment')} />
      </div>

      <div style={fieldStyles.field}>
        <label style={fieldStyles.label}>Дата открытия</label>
        <input style={fieldStyles.input} type="date" value={form.open_date} onChange={handleOpenDateChange} />
      </div>

      <div style={fieldStyles.field}>
        <label style={fieldStyles.label}>Дата закрытия</label>
        <input
          style={fieldStyles.input}
          type="date"
          value={form.close_date || ''}
          readOnly
          placeholder="авто: срок + дата открытия"
        />
      </div>

      <div style={fieldStyles.field}>
        <label style={fieldStyles.label}>Дата платежа по графику</label>
        <input style={fieldStyles.input} type="date" value={form.payment_date} onChange={set('payment_date')} />
      </div>

      {error && <div style={fieldStyles.error}>{error}</div>}

      <div style={fieldStyles.actions}>
        <button type="submit" disabled={saving} style={{ ...fieldStyles.btn, ...fieldStyles.primary }}>
          {saving ? 'Сохранение…' : 'Сохранить'}
        </button>
      </div>
    </form>
  )
}