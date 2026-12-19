import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Product, ProductType } from '../types'
import { fetchProducts, savePayment } from '../lib/api'
import type { SavePaymentResult } from '../lib/api'
import { ProductCard } from './ProductCard'
import { AddProductForm } from './AddProductForm'
import { ProductDetail } from './ProductDetail'
import { LoginPage } from './LoginPage'
import { useAuth } from '../auth/AuthContext'
import { Plus, LogOut, ChevronDown, ChevronRight } from 'lucide-react'

export function App() {
  const { user, loading: authLoading, signOut } = useAuth()
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [openType, setOpenType] = useState<ProductType | null>('credit')
  const [showAdd, setShowAdd] = useState(false)
  const [detailProduct, setDetailProduct] = useState<Product | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setProducts(await fetchProducts())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось загрузить данные')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user) load()
  }, [user, load])

  const credits = useMemo(() => products.filter((p) => p.type === 'credit'), [products])
  const cards = useMemo(() => products.filter((p) => p.type === 'card'), [products])

  const applyPayment = async (res: SavePaymentResult) => {
    setProducts((prev) => prev.map((p) => (p.id === res.product.id ? res.product : p)))
    setDetailProduct(res.product)
  }

  const handleSavePayment = async (paymentDate: string, amount: number, balanceInput: number, product: Product) => {
    return savePayment(product, paymentDate, amount, balanceInput)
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

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <h1 style={styles.title}>Мои кредиты</h1>
        <div style={styles.headerRight}>
          <span style={styles.userEmail}>{user.email}</span>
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
        </>
      )}

      {detailProduct && (
        <ProductDetail
          product={detailProduct}
          onClose={() => setDetailProduct(null)}
          onPaymentApplied={applyPayment}
          onPaymentSave={handleSavePayment}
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
}