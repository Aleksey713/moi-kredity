import { useEffect, useState } from 'react'
import type { Payment, Product } from '../types'
import { fetchPayments } from '../lib/api'
import type { SavePaymentResult } from '../lib/api'
import { interestForPeriod } from '../lib/payments'
import { fmtDate, money, todayISO, availableLimit } from '../lib/format'
import { PaymentForm } from './PaymentForm'
import { ProgressBar } from './ProgressBar'
import { BankIcon } from './BankIcon'
import { EditProductForm } from './EditProductForm'
import { X, Wallet, Pencil, Trash2 } from 'lucide-react'

export function ProductDetail({
  product,
  onClose,
  onPaymentApplied,
  onPaymentSave,
  onProductEdit,
  onProductDelete,
}: {
  product: Product
  onClose: () => void
  onPaymentApplied: (res: SavePaymentResult) => void
  onPaymentSave: (paymentDate: string, amount: number, balanceInput: number, product: Product) => Promise<SavePaymentResult>
  onProductEdit: (p: Product) => void
  onProductDelete: (p: Product) => void
}) {
  const [payments, setPayments] = useState<Payment[]>([])
  const [showForm, setShowForm] = useState(false)
  const [showEdit, setShowEdit] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadPayments = async () => {
    try {
      setPayments(await fetchPayments(product.id))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось загрузить историю')
    }
  }

  useEffect(() => {
    loadPayments()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id])

  const handleSave = async (paymentDate: string, amount: number, balanceInput: number) => {
    const res = await onPaymentSave(paymentDate, amount, balanceInput, product)
    onPaymentApplied(res)
    setShowForm(false)
    await loadPayments()
  }

  const totalPaid = payments.reduce((s, p) => s + p.amount, 0)
  const totalInterest = payments.reduce((s, p) => s + p.interest, 0)
  const totalPrincipal = payments.reduce((s, p) => s + p.principal, 0)
  const nextInterest = interestForPeriod(product, todayISO())

  return (
    <div style={overlayStyles.overlay} onClick={onClose}>
      <div style={overlayStyles.modal} onClick={(e) => e.stopPropagation()}>
        <div style={overlayStyles.header}>
          <div style={overlayStyles.headerTitle}>
            <BankIcon name={product.bank} size={36} />
            <h2 style={overlayStyles.h2}>
              {product.type === 'card' ? 'Кредитная карта' : 'Кредит'} · {product.bank}
            </h2>
          </div>
          <button onClick={onClose} style={overlayStyles.close} aria-label="Закрыть">
            <X size={20} />
          </button>
        </div>

        {error && <div style={overlayStyles.error}>{error}</div>}

        <div style={overlayStyles.info}>
          <InfoRow label="Тип" value={product.type === 'card' ? 'Кредитная карта' : 'Кредит'} />
          <InfoRow label="Банк" value={product.bank} />
          <InfoRow label="Лимит" value={money(product.limit)} />
          {product.type === 'card' ? (
            <>
              <InfoRow label="Доступно" value={money(product.balance)} />
              <InfoRow label="Задолженность" value={money(availableLimit(product.limit, product.balance))} strong />
            </>
          ) : (
            <InfoRow label="Остаток" value={money(product.balance)} strong />
          )}
          <InfoRow label="Ставка" value={product.rate ? `${product.rate}% годовых` : '—'} />
          <InfoRow label="Срок" value={product.term_months ? `${product.term_months} мес.` : '—'} />
          {product.monthly_payment > 0 && (
            <InfoRow label="Ежемесячный платеж" value={money(product.monthly_payment)} />
          )}
          <InfoRow label="Дата открытия" value={fmtDate(product.open_date)} />
          <InfoRow label="Дата закрытия" value={fmtDate(product.close_date)} />
          <InfoRow label="Дата платежа по графику" value={fmtDate(product.payment_date)} />
          {nextInterest > 0 && (
            <InfoRow label="Проценты к ближайшей дате" value={money(nextInterest)} />
          )}
        </div>

        {(() => {
          const isCard = product.type === 'card'
          // Карта: исчерпание = Задолженность/Лимит = (Лимит − balance)/Лимит.
          // Кредит: погашение = 1 − остаток/Лимит.
          const percent =
            product.limit <= 0
              ? 0
              : isCard
                ? ((product.limit - product.balance) / product.limit) * 100
                : (1 - product.balance / product.limit) * 100
          return (
            <div style={overlayStyles.progressWrap}>
              <ProgressBar
                percent={percent}
                label={isCard ? 'Исчерпание лимита' : 'Погашение кредита'}
              />
            </div>
          )
        })()}

        <div style={overlayStyles.paymentBtnWrap}>
          <button onClick={() => setShowForm((v) => !v)} style={overlayStyles.payBtn}>
            <Wallet size={18} style={{ marginRight: 6 }} />
            {showForm ? 'Скрыть форму' : 'Внести платёж'}
          </button>
          <button onClick={() => { setShowEdit((v) => !v); setShowForm(false) }} style={overlayStyles.editBtn}>
            <Pencil size={16} style={{ marginRight: 6 }} />
            {showEdit ? 'Скрыть редактирование' : 'Редактировать'}
          </button>
          <button
            onClick={() => {
              const ok = window.confirm(
                `Удалить «${product.bank}»? Все платежи по нему будут удалены безвозвратно.`
              )
              if (ok) onProductDelete(product)
            }}
            style={overlayStyles.deleteBtn}
          >
            <Trash2 size={16} style={{ marginRight: 6 }} />
            Удалить
          </button>
        </div>

        {showEdit && (
          <EditProductForm
            product={product}
            onSaved={(p) => { onProductEdit(p); setShowEdit(false) }}
            onCancel={() => setShowEdit(false)}
          />
        )}

        {showForm && (
          <PaymentForm
            product={product}
            onSave={handleSave}
            onCancel={() => setShowForm(false)}
          />
        )}

        <h3 style={overlayStyles.h3}>История платежей</h3>
        {payments.length === 0 ? (
          <p style={overlayStyles.muted}>Платежей пока нет</p>
        ) : (
          <table style={overlayStyles.table}>
            <thead>
              <tr>
                <th>Дата</th>
                <th>Сумма</th>
                <th>Проценты</th>
                <th>Основной долг</th>
                <th>Остаток</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td>{fmtDate(p.payment_date)}</td>
                  <td>{money(p.amount)}</td>
                  <td>{money(p.interest)}</td>
                  <td>{money(p.principal)}</td>
                  <td>{money(p.balance_after)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Итого</td>
                <td>{money(totalPaid)}</td>
                <td>{money(totalInterest)}</td>
                <td>{money(totalPrincipal)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        )}

        <div style={overlayStyles.summary}>
          <span>Всего внесено: <b>{money(totalPaid)}</b></span>
          <span>Из них проценты: <b>{money(totalInterest)}</b></span>
          <span>Основной долг: <b>{money(totalPrincipal)}</b></span>
        </div>
      </div>
    </div>
  )
}

function InfoRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div style={overlayStyles.infoRow}>
      <span style={overlayStyles.infoLabel}>{label}</span>
      <span style={{ fontWeight: strong ? 700 : 500 }}>{value}</span>
    </div>
  )
}

const overlayStyles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0,0,0,0.45)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    zIndex: 100,
  },
  modal: {
    background: '#fff',
    borderRadius: 12,
    maxWidth: 640,
    width: '100%',
    maxHeight: '90vh',
    overflowY: 'auto',
    padding: 20,
  },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  headerTitle: { display: 'flex', alignItems: 'center', gap: 10 },
  h2: { margin: 0, fontSize: 22 },
  close: {
    border: 'none',
    background: 'transparent',
    fontSize: 20,
    cursor: 'pointer',
    color: '#666',
  },
  info: {
    border: '1px solid #eee',
    borderRadius: 8,
    padding: '8px 14px',
    background: '#fafafa',
    marginBottom: 14,
  },
  infoRow: { display: 'flex', justifyContent: 'space-between', padding: '5px 0' },
  infoLabel: { color: '#888' },
  progressWrap: { marginBottom: 14 },
  paymentBtnWrap: { marginBottom: 14 },
  payBtn: {
    padding: '10px 18px',
    borderRadius: 8,
    border: 'none',
    background: '#52c41a',
    color: '#fff',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: 14,
  },
  editBtn: {
    padding: '10px 18px',
    borderRadius: 8,
    border: 'none',
    background: '#1677ff',
    color: '#fff',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: 14,
    marginLeft: 8,
  },
  deleteBtn: {
    padding: '10px 18px',
    borderRadius: 8,
    border: 'none',
    background: '#ff4d4f',
    color: '#fff',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: 14,
    marginLeft: 8,
  },
  h3: { margin: '0 0 8px', fontSize: 16 },
  muted: { color: '#999' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 13 },
  summary: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
    marginTop: 12,
    paddingTop: 12,
    borderTop: '1px solid #eee',
  },
  error: {
    background: '#fff1f0',
    border: '1px solid #ffa39e',
    color: '#cf1322',
    padding: '8px 12px',
    borderRadius: 6,
    margin: '8px 0',
  },
}