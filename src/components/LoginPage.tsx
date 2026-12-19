import { useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../auth/AuthContext'

type Mode = 'signin' | 'signup'

export function LoginPage() {
  const { signIn, signUp, signInWithOAuth } = useAuth()
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [confirmMsg, setConfirmMsg] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setConfirmMsg(null)
    if (!email.trim() || !password) {
      setError('Введите email и пароль')
      return
    }
    setPending(true)
    try {
      if (mode === 'signup') {
        await signUp(email.trim(), password)
        setConfirmMsg(
          'Регистрация завершена. Проверьте почту и подтвердите email, затем войдите.',
        )
      } else {
        await signIn(email.trim(), password)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка входа')
    } finally {
      setPending(false)
    }
  }

  const handleOAuth = async (provider: string) => {
    setError(null)
    setConfirmMsg(null)
    setPending(true)
    try {
      await signInWithOAuth(provider)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка входа через провайдера')
      setPending(false)
    }
  }

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <h1 style={styles.title}>Мои кредиты</h1>
        <p style={styles.subtitle}>{mode === 'signin' ? 'Вход в аккаунт' : 'Создание аккаунта'}</p>

        {confirmMsg && <div style={styles.success}>{confirmMsg}</div>}
        {error && <div style={styles.error}>{error}</div>}

        <div style={styles.oauth}>
          <button type="button" onClick={() => handleOAuth('google')} disabled={pending} style={styles.oauthBtn}>
            Войти через Google
          </button>
          <button type="button" onClick={() => handleOAuth('yandex')} disabled={pending} style={styles.oauthBtn}>
            Войти через Яндекс
          </button>
          <button type="button" onClick={() => handleOAuth('github')} disabled={pending} style={styles.oauthBtn}>
            Войти через GitHub
          </button>
        </div>

        <div style={styles.divider}>
          <span style={styles.dividerLine} />
          <span>или</span>
          <span style={styles.dividerLine} />
        </div>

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

          <div style={styles.field}>
            <label style={styles.label}>Пароль</label>
            <input
              style={styles.input}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              placeholder="••••••••"
            />
          </div>

          {error && <button type="button" onClick={() => setError(null)} style={styles.smallLink}>Сбросить ошибку</button>}

          <button type="submit" disabled={pending} style={styles.primary}>
            {pending ? 'Подождите…' : mode === 'signin' ? 'Войти' : 'Зарегистрироваться'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => {
            setMode((m) => (m === 'signin' ? 'signup' : 'signin'))
            setError(null)
          }}
          style={styles.link}
        >
          {mode === 'signin' ? 'Нет аккаунта? Зарегистрируйтесь' : 'Есть аккаунт? Войдите'}
        </button>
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
    maxWidth: 380,
  },
  title: { margin: 0, fontSize: 26, textAlign: 'center' },
  subtitle: { textAlign: 'center', color: '#888', margin: '6px 0 20px' },
  form: { display: 'flex', flexDirection: 'column', gap: 14 },
  oauth: { display: 'flex', flexDirection: 'column', gap: 10 },
  oauthBtn: {
    padding: '11px 14px',
    borderRadius: 8,
    border: '1px solid #d9d9d9',
    background: '#fff',
    color: '#333',
    fontWeight: 600,
    fontSize: 14,
    cursor: 'pointer',
  },
  divider: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    margin: '18px 0',
    color: '#bbb',
    fontSize: 13,
  },
  dividerLine: { flex: 1, height: 1, background: '#eee' },
  field: { display: 'flex', flexDirection: 'column', gap: 4 },
  label: { fontSize: 13, color: '#666' },
  input: {
    padding: '10px 12px',
    borderRadius: 8,
    border: '1px solid #d9d9d9',
    fontSize: 14,
  },
  primary: {
    padding: '11px 14px',
    borderRadius: 8,
    border: 'none',
    background: '#1677ff',
    color: '#fff',
    fontWeight: 600,
    fontSize: 15,
    cursor: 'pointer',
    marginTop: 4,
  },
  link: {
    marginTop: 16,
    background: 'transparent',
    border: 'none',
    color: '#1677ff',
    cursor: 'pointer',
    fontSize: 14,
    display: 'block',
    width: '100%',
  },
  smallLink: { background: 'none', border: 'none', color: '#888', cursor: 'pointer', fontSize: 12, textAlign: 'left', padding: 0 },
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
    padding: '9px 12px',
    borderRadius: 8,
    fontSize: 13,
    marginBottom: 12,
  },
}