import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Payment, Product, ProductType } from '../types'
import { fetchProducts, fetchAllPayments, savePayment, deleteProduct } from '../lib/api'
import type { SavePaymentResult } from '../lib/api'
import { isPaidOff, money } from '../lib/format'
import { ProductCard } from './ProductCard'
import { AddProductForm } from './AddProductForm'
import { ProductDetail } from './ProductDetail'
import { LoginPage } from './LoginPage'
import { useAuth } from '../auth/AuthContext'
import { Analytics } from './Analytics'
import { Plus, LogOut, ChevronDown, ChevronRight, BarChart3 } from 'lucide-react'

export function App() {
  const { user, loading: authLoading, signOut } = useAuth()
  const [products, setProducts] = useState<Product[]>([])
  const [allPayments, setAllPayments] = useState<Payment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [openType, setOpenType] = useState<ProductType | 'paid' | null>(null)
  const [showAdd, setShowAdd] = useState(false)
  const [detailProduct, setDetailProduct] = useState<Product | null>(null)
  const [showAnalytics, setShowAnalytics] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [prods, pays] = await Promise.all([fetchProducts(), fetchAllPayments()])
      setProducts(prods)
      setAllPayments(pays)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось загрузить данные')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user) load()
  }, [user, load])

  const credits = useMemo(() => products.filter((p) => p.type === 'credit' && !isPaidOff(p)), [products])
  const cards = useMemo(() => products.filter((p) => p.type === 'card' && !isPaidOff(p)), [products])
  const paidOff = useMemo(() => products.filter((p) => isPaidOff(p)), [products])

  const applyPayment = async (res: SavePaymentResult) => {
    setProducts((prev) => prev.map((p) => (p.id === res.product.id ? res.product : p)))
    setAllPayments((prev) => [...prev.filter((x) => x.id !== res.payment.id), res.payment])
    setDetailProduct(res.product)
  }

  const totals = useMemo(() => {
    const totalPaid = allPayments.reduce((s, p) => s + p.amount, 0)
    const totalInterest = allPayments.reduce((s, p) => s + p.interest, 0)
    const totalPrincipal = allPayments.reduce((s, p) => s + p.principal, 0)
    return { totalPaid, totalInterest, totalPrincipal }
  }, [allPayments])

  const handleSavePayment = async (paymentDate: string, amount: number, balanceInput: number, product: Product) => {
    return savePayment(product, paymentDate, amount, balanceInput)
  }

  const handleProductEdit = (p: Product) => {
    setProducts((prev) => prev.map((x) => (x.id === p.id ? p : x)))
    setDetailProduct(p)
  }

  const handleProductDelete = async (p: Product) => {
    try {
      await deleteProduct(p.id)
      setProducts((prev) => prev.filter((x) => x.id !== p.id))
      setAllPayments((prev) => prev.filter((x) => x.product_id !== p.id))
      setDetailProduct(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось удалить продукт')
    }
  }

  const handleSignOut = async () => {
    try {
      await signOut()
      setOpenType(null)
      setShowAdd(false)
      setDetailProduct(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось выйти')
    }
  }

  if (authLoading) {
    return <div style={styles.page}><p style={styles.muted}>Загрузка…</p></div>
  }

  if (!user) {
    return <LoginPage />
  }

  if (showAnalytics) {
    return <Analytics products={products} onBack={() => setShowAnalytics(false)} />
  }

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <h1 style={styles.title}>Мои кредиты</h1>
        <div style={styles.headerRight}>
          <span style={styles.userEmail}>{user.email}</span>
          <button onClick={() => setShowAnalytics(true)} style={styles.analyticsBtn} title="Аналитика">
            <BarChart3 size={14} /> Аналитика
          </button>
          <button onClick={handleSignOut} style={styles.logoutBtn} title="Выйти">
            <LogOut size={14} /> Выйти
          </button>
          <button onClick={() => setShowAdd((v) => !v)} style={styles.addBtn}>
            {showAdd ? <ChevronRight size={16} /> : <Plus size={16} />}
            {showAdd ? 'Закрыть' : 'Добавить новый продукт'}
          </button>
        </div>
      </header>

      {error && <div style={styles.error}>{error}</div>}

      {loading ? (
        <p style={styles.muted}>Загрузка…</p>
      ) : (
        <>
          {showAdd && (
            <AddProductForm
              onCreated={(p) => {
                setProducts((prev) => [p, ...prev])
                setShowAdd(false)
              }}
            />
          )}

          <Spoiler
            label="Кредиты"
            count={credits.length}
            open={openType === 'credit'}
            onToggle={() => setOpenType(openType === 'credit' ? null : 'credit')}
          >
            <ProductGrid
              products={credits}
              onOpen={setDetailProduct}
              emptyHint="Кредитов пока нет"
            />
          </Spoiler>

          <Spoiler
            label="Кредитные карты"
            count={cards.length}
            open={openType === 'card'}
            onToggle={() => setOpenType(openType === 'card' ? null : 'card')}
          >
            <ProductGrid
              products={cards}
              onOpen={setDetailProduct}
              emptyHint="Кредитных карт пока нет"
            />
          </Spoiler>

          <Spoiler
            label="Погашенные"
            count={paidOff.length}
            open={openType === 'paid'}
            onToggle={() => setOpenType(openType === 'paid' ? null : 'paid')}
          >
            <ProductGrid
              products={paidOff}
              onOpen={setDetailProduct}
              emptyHint="Погашенных продуктов нет"
            />
          </Spoiler>

          {allPayments.length > 0 && (
            <footer style={styles.footer}>
              <h2 style={styles.footerTitle}>Итоги</h2>
              <div style={styles.footerGrid}>
                <div style={styles.footerItem}>
                  <span style={styles.footerLabel}>Всего внесено</span>
                  <span style={styles.footerValue}>{money(totals.totalPaid)}</span>
                </div>
                <div style={styles.footerItem}>
                  <span style={styles.footerLabel}>Переплата (проценты)</span>
                  <span style={styles.footerValue}>{money(totals.totalInterest)}</span>
                </div>
                <div style={styles.footerItem}>
                  <span style={styles.footerLabel}>Основной долг</span>
                  <span style={styles.footerValue}>{money(totals.totalPrincipal)}</span>
                </div>
              </div>
            </footer>
          )}
        </>
      )}

      {detailProduct && (
        <ProductDetail
          product={detailProduct}
          onClose={() => setDetailProduct(null)}
          onPaymentApplied={applyPayment}
          onPaymentSave={handleSavePayment}
          onProductEdit={handleProductEdit}
          onProductDelete={handleProductDelete}
        />
      )}
    </div>
  )
}

function Spoiler({
  label,
  count,
  open,
  onToggle,
  children,
}: {
  label: string
  count: number
  open: boolean
  onToggle: () => void
  children: React.ReactNode
}) {
  return (
    <section style={styles.spoiler}>
      <button onClick={onToggle} style={styles.spoilerHeader}>
        <span style={styles.spoilerArrow}>
          {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </span>
        <span style={styles.spoilerLabel}>{label}</span>
        <span style={styles.spoilerCount}>{count}</span>
      </button>
      {open && <div style={styles.spoilerBody}>{children}</div>}
    </section>
  )
}

function ProductGrid({
  products,
  onOpen,
  emptyHint,
}: {
  products: Product[]
  onOpen: (p: Product) => void
  emptyHint: string
}) {
  if (products.length === 0) return <p style={styles.muted}>{emptyHint}</p>
  return (
    <div style={styles.grid}>
      {products.map((p) => (
        <ProductCard key={p.id} product={p} onOpen={() => onOpen(p)} />
      ))}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  page: { maxWidth: 900, margin: '0 auto', padding: '24px 16px', fontFamily: 'system-ui, sans-serif' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 8, flexWrap: 'wrap' },
  headerRight: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  userEmail: { color: '#666', fontSize: 13 },
  logoutBtn: {
    padding: '8px 12px',
    borderRadius: 8,
    border: '1px solid #d9d9d9',
    background: '#fff',
    color: '#555',
    fontSize: 13,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
  },
  analyticsBtn: {
    padding: '8px 12px',
    borderRadius: 8,
    border: '1px solid #1677ff',
    background: '#fff',
    color: '#1677ff',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
  },
  title: { margin: 0, fontSize: 28 },
  addBtn: {
    padding: '10px 16px',
    borderRadius: 8,
    border: 'none',
    background: '#1677ff',
    color: '#fff',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
  },
  error: {
    background: '#fff1f0',
    border: '1px solid #ffa39e',
    color: '#cf1322',
    padding: '10px 12px',
    borderRadius: 8,
    margin: '12px 0',
  },
  muted: { color: '#999' },
  spoiler: { border: '1px solid #eee', borderRadius: 10, marginBottom: 12, overflow: 'hidden' },
  spoilerHeader: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '14px 16px',
    background: '#fafafa',
    border: 'none',
    cursor: 'pointer',
    fontSize: 16,
    fontWeight: 600,
    textAlign: 'left',
  },
  spoilerArrow: { fontSize: 12, color: '#666' },
  spoilerLabel: { flex: 1 },
  spoilerCount: {
    background: '#1677ff',
    color: '#fff',
    borderRadius: 999,
    padding: '1px 10px',
    fontSize: 13,
  },
  spoilerBody: { padding: 16, background: '#fff' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 },
  footer: { border: '1px solid #eee', borderRadius: 10, padding: 16, marginTop: 16, background: '#fafafa' },
  footerTitle: { margin: '0 0 12px', fontSize: 16 },
  footerGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 },
  footerItem: { display: 'flex', flexDirection: 'column', gap: 4 },
  footerLabel: { color: '#888', fontSize: 13 },
  footerValue: { fontWeight: 700, fontSize: 16 },
}