import { useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../auth/AuthContext'
import { ArrowLeft, Mail } from 'lucide-react'

export function ForgotPassword({ onBack }: { onBack: () => void }) {
  const { resetPassword } = useAuth()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [pending, setPending] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!email.trim()) {
      setError('Введите email')
      return
    }
    setPending(true)
    try {
      await resetPassword(email.trim())
      setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось отправить ссылку')
    } finally {
      setPending(false)
    }
  }

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <button onClick={onBack} style={styles.back}>
          <ArrowLeft size={16} /> Назад
        </button>
        <h1 style={styles.title}>Восстановление пароля</h1>
        <p style={styles.subtitle}>Отправим ссылку для сброса на вашу почту</p>

        {done ? (
          <div style={styles.success}>
            Если аккаунт с этим email существует, ссылка для восстановления отправлена.
            Проверьте почту (включая спам).
          </div>
        ) : (
          <>
            {error && <div style={styles.error}>{error}</div>}
            <form onSubmit={submit} style={styles.form}>
              <div style={styles.field}>
                <label style={styles.label}>Email</label>
                <input
                  style={styles.input}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  placeholder="you@example.com"
                />
              </div>
              <button type="submit" disabled={pending} style={styles.primary}>
                <Mail size={16} style={{ marginRight: 6 }} />
                {pending ? 'Отправка…' : 'Отправить ссылку'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#f5f5f5',
    padding: 16,
  },
  card: {
    background: '#fff',
    borderRadius: 12,
    boxShadow: '0 4px 24px rgba(0,0,0,0.08)',
    padding: 32,
    width: '100%',
    maxWidth: 400,
    position: 'relative',
  },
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
    marginBottom: 16,
  },
  title: { margin: 0, fontSize: 24 },
  subtitle: { color: '#888', margin: '6px 0 20px' },
  error: {
    background: '#fff1f0',
    border: '1px solid #ffa39e',
    color: '#cf1322',
    padding: '9px 12px',
    borderRadius: 8,
    fontSize: 13,
    marginBottom: 12,
  },
  success: {
    background: '#f6ffed',
    border: '1px solid #b7eb8f',
    color: '#389e0d',
    padding: '12px',
    borderRadius: 8,
    fontSize: 14,
    lineHeight: 1.5,
  },
  form: { display: 'flex', flexDirection: 'column', gap: 12 },
  field: { display: 'flex', flexDirection: 'column', gap: 4 },
  label: { fontSize: 13, color: '#666' },
  input: { padding: '10px 12px', borderRadius: 8, border: '1px solid #d9d9d9', fontSize: 14 },
  primary: {
    padding: '11px 14px',
    borderRadius: 8,
    border: 'none',
    background: '#1677ff',
    color: '#fff',
    fontWeight: 600,
    fontSize: 15,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
}