import { useMemo } from 'react'
import type { Product } from '../types'
import { money } from '../lib/format'
import { ArrowLeft, BarChart3 } from 'lucide-react'

export function Analytics({ products, onBack }: { products: Product[]; onBack: () => void }) {
  const stats = useMemo(() => {
    const credits = products.filter((p) => p.type === 'credit')
    const cards = products.filter((p) => p.type === 'card')

    const sum = (arr: Product[], key: 'limit' | 'balance') => arr.reduce((s, p) => s + p[key], 0)

    const credit = { count: credits.length, limit: sum(credits, 'limit'), balance: sum(credits, 'balance') }
    // У карт в balance лежат доступные средства, задолженность = Лимит − balance.
    const cardDebt = cards.reduce((s, p) => s + Math.max(0, p.limit - p.balance), 0)
    const card = { count: cards.length, limit: sum(cards, 'limit'), balance: cardDebt }

    return {
      credits,
      cards,
      totalLimit: credit.limit + card.limit,
      totalBalance: credit.balance + card.balance,
      credit,
      card,
    }
  }, [products])

  const totalAvailable = Math.max(0, stats.totalLimit - stats.totalBalance)

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <button onClick={onBack} style={styles.back}>
          <ArrowLeft size={16} /> Назад
        </button>
        <h1 style={styles.title}>
          <BarChart3 size={22} style={{ verticalAlign: 'middle', marginRight: 8 }} />
          Аналитика
        </h1>
      </header>

      {/* Сводные карточки */}
      <div style={styles.grid}>
        <Stat label="Общий лимит" value={money(stats.totalLimit)} />
        <Stat label="Общая задолженность" value={money(stats.totalBalance)} highlight />
        <Stat label="Доступно" value={money(totalAvailable)} />
        <Stat label="Продуктов" value={`${products.length}`} />
      </div>

      <div style={styles.section}>
        <h2 style={styles.h2}>Степень задолженности по всем продуктам</h2>
        <div style={styles.pctRow}>
          <span style={styles.pctLabel}>Осталось доступно</span>
          <span style={styles.pctValue}>{Math.round(totalAvailable)} ₽</span>
        </div>
        {/* Упрощённый индикатор загрузки/погашения */}
        <div style={styles.progressRow}>
          <span style={styles.progressLabel}>Задолженность / Лимит</span>
          <ProgressInline pct={(stats.totalLimit ? (stats.totalBalance / stats.totalLimit) * 100 : 0)} />
        </div>
      </div>

      {/* Разбивка по типам */}
      <div style={styles.section}>
        <h2 style={styles.h2}>По типам</h2>
        <TypeRow type="Кредиты" count={stats.credit.count} limit={stats.credit.limit} balance={stats.credit.balance} />
        <TypeRow type="Кредитные карты" count={stats.card.count} limit={stats.card.limit} balance={stats.card.balance} />
      </div>

      {/* Таблица по продуктам */}
      <div style={styles.section}>
        <h2 style={styles.h2}>По продуктам</h2>
        <table style={styles.table}>
          <thead>
            <tr>
              <th>Продукт</th>
              <th>Лимит</th>
              <th>Задолженность</th>
              <th>Доступно</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => {
              const isCard = p.type === 'card'
              // Для карты: задолженность = Лимит − баланс (баланс хранит доступные средства),
              // для кредита balance — остаток долга (задолженность).
              const debt = isCard ? Math.max(0, p.limit - p.balance) : p.balance
              const available = isCard ? p.balance : Math.max(0, p.limit - p.balance)
              return (
                <tr key={p.id}>
                  <td>{p.bank}</td>
                  <td>{money(p.limit)}</td>
                  <td>{money(debt)}</td>
                  <td>{money(available)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div style={{ ...styles.statCard, ...(highlight ? { borderColor: '#ffa39e', background: '#fff1f0' } : {}) }}>
      <div style={styles.statLabel}>{label}</div>
      <div style={{ ...styles.statValue, ...(highlight ? { color: '#cf1322' } : {}) }}>{value}</div>
    </div>
  )
}

function TypeRow({ type, count, limit, balance }: { type: string; count: number; limit: number; balance: number }) {
  const paid = limit > 0 ? ((limit - balance) / limit) * 100 : 0
  return (
    <div style={styles.typeRow}>
      <div style={styles.typeInfo}>
        <span style={styles.typeName}>{type}</span>
        <span style={styles.typeCount}>{count}</span>
      </div>
      <div style={styles.typeNums}>
        <span>Лимит {money(limit)}</span>
        <span>Задолженность {money(balance)}</span>
      </div>
      <ProgressInline pct={paid} />
    </div>
  )
}

function ProgressInline({ pct }: { pct: number }) {
  const clamped = Math.max(0, Math.min(100, pct))
  return (
    <div style={styles.track}>
      <div style={{ ...styles.fill, width: `${clamped}%` }} />
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  page: { maxWidth: 900, margin: '0 auto', padding: '24px 16px', fontFamily: 'system-ui, sans-serif' },
  header: { marginBottom: 20 },
  back: {
    background: 'none',
    border: 'none',
    color: '#1677ff',
    cursor: 'pointer',
    fontSize: 14,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: 0,
    marginBottom: 8,
  },
  title: { margin: 0, fontSize: 26 },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 20 },
  statCard: { border: '1px solid #eee', borderRadius: 10, padding: 14, background: '#fff' },
  statLabel: { color: '#888', fontSize: 13, marginBottom: 6 },
  statValue: { fontSize: 20, fontWeight: 700 },
  section: { border: '1px solid #eee', borderRadius: 10, padding: 16, marginBottom: 16, background: '#fff' },
  h2: { margin: '0 0 12px', fontSize: 17 },
  pctRow: { display: 'flex', justifyContent: 'space-between', marginBottom: 8 },
  pctLabel: { color: '#888' },
  pctValue: { fontWeight: 600 },
  progressRow: { display: 'flex', flexDirection: 'column', gap: 6 },
  progressLabel: { color: '#888', fontSize: 13 },
  typeRow: { borderTop: '1px solid #f0f0f0', paddingTop: 10, marginBottom: 10 },
  typeInfo: { display: 'flex', justifyContent: 'space-between', marginBottom: 4 },
  typeName: { fontWeight: 600 },
  typeCount: { color: '#888' },
  typeNums: { display: 'flex', gap: 16, color: '#555', fontSize: 13, marginBottom: 8 },
  track: { height: 8, borderRadius: 999, background: '#eee', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 999, background: '#1677ff' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 14 },
}