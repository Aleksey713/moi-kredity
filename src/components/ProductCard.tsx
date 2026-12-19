import type { Product } from '../types'
import { money, isPaidOff } from '../lib/format'
import { ProgressBar } from './ProgressBar'
import { BankIcon } from './BankIcon'

export function ProductCard({ product, onOpen }: { product: Product; onOpen: () => void }) {
  const isCard = product.type === 'card'
  // Для карты product.balance — «Текущий баланс», т.е. доступные средства.
  // Задолженность = Лимит − баланс. Исчерпание = Задолженность / Лимит.
  const available = isCard ? product.balance : 0
  const debt = isCard ? product.limit - product.balance : 0
  const cardPercent = product.limit > 0 ? (debt / product.limit) * 100 : 0
  // Для кредита product.balance — остаток долга. Погашение = 1 − остаток/Лимит.
  const creditPercent = product.limit > 0 ? ((product.limit - product.balance) / product.limit) * 100 : 0

  return (
    <div style={styles.card} onClick={onOpen} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpen()}>
      <div style={styles.bankRow}>
        <BankIcon name={product.bank} size={32} />
        <div style={styles.bank}>{product.bank}</div>
      </div>
      <div style={styles.row}>
        <span style={styles.label}>Лимит</span>
        <span style={styles.value}>{money(product.limit)}</span>
      </div>
      {isCard ? (
        <>
          <div style={styles.row}>
            <span style={styles.label}>Доступно</span>
            <span style={styles.value}>{money(available)}</span>
          </div>
          <div style={styles.row}>
            <span style={styles.label}>Задолженность</span>
            <span style={styles.value}>{money(debt)}</span>
          </div>
        </>
      ) : (
        <div style={styles.row}>
          <span style={styles.label}>Остаток</span>
          <span style={styles.value}>{money(product.balance)}</span>
        </div>
      )}
      <ProgressBar
        percent={isCard ? cardPercent : creditPercent}
        label={isCard ? 'Исчерпание лимита' : 'Погашение кредита'}
      />
      {product.rate > 0 && <div style={styles.meta}>Ставка {product.rate}%</div>}
      {product.monthly_payment > 0 && <div style={styles.meta}>Платёж {money(product.monthly_payment)}/мес</div>}
      {isPaidOff(product) && <div style={styles.paidBadge}>Погашен</div>}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  card: {
    border: '1px solid #e8e8e8',
    borderRadius: 10,
    padding: 14,
    cursor: 'pointer',
    background: '#fff',
    boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
    transition: 'box-shadow .15s',
  },
  bank: { fontWeight: 700, fontSize: 15 },
  bankRow: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 },
  row: { display: 'flex', justifyContent: 'space-between', padding: '3px 0', fontSize: 14 },
  label: { color: '#888' },
  value: { fontWeight: 600 },
  meta: { marginTop: 8, fontSize: 13, color: '#666' },
  paidBadge: {
    marginTop: 10,
    display: 'inline-block',
    padding: '2px 10px',
    borderRadius: 999,
    background: '#f6ffed',
    border: '1px solid #b7eb8f',
    color: '#389e0d',
    fontSize: 12,
    fontWeight: 600,
  },
}