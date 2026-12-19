// Упрощённые иконки-логотипы банков (буква банка в фирменном цвете).
// Для неизвестного банка — нейтральная заглушка с первой буквой названия.
const BANK_MAP: Record<string, { bg: string; fg: string }> = {
  'сбер': { bg: '#21a038', fg: '#ffffff' },
  'сбербанк': { bg: '#21a038', fg: '#ffffff' },
  'т-банк': { bg: '#333333', fg: '#ffe100' },
  'т банк': { bg: '#333333', fg: '#ffe100' },
  'альфа': { bg: '#ef3124', fg: '#ffffff' },
  'альфа-банк': { bg: '#ef3124', fg: '#ffffff' },
  'втб': { bg: '#0a2896', fg: '#ffffff' },
  'совкомбанк': { bg: '#ffdd00', fg: '#000000' },
  'озон банк': { bg: '#005bff', fg: '#ffffff' },
  'банк озон': { bg: '#005bff', fg: '#ffffff' },
  'озон': { bg: '#005bff', fg: '#ffffff' },
  'яндекс': { bg: '#fc3f1d', fg: '#ffffff' },
  'яндекс банк': { bg: '#fc3f1d', fg: '#ffffff' },
  'газпромбанк': { bg: '#0e509e', fg: '#ffffff' },
  'газпром': { bg: '#0e509e', fg: '#ffffff' },
  'райффайзен': { bg: '#fbb500', fg: '#231f20' },
  'тинькофф': { bg: '#333333', fg: '#ffe100' },
  'почта банк': { bg: '#3f5dbe', fg: '#ffcb05' },
  'почта': { bg: '#3f5dbe', fg: '#ffcb05' },
  'промсвязьбанк': { bg: '#00a0e3', fg: '#ffffff' },
  'псб': { bg: '#00a0e3', fg: '#ffffff' },
  'россельхозбанк': { bg: '#00a64e', fg: '#ffffff' },
  'открытие': { bg: '#0070c0', fg: '#ffffff' },
  'сетелем': { bg: '#ba1900', fg: '#ffffff' },
  'мтс банк': { bg: '#e30613', fg: '#ffffff' },
  'хкф': { bg: '#ff6600', fg: '#ffffff' },
}

export function BankIcon({ name, size = 40 }: { name: string; size?: number }) {
  const key = name.toLowerCase()
  const match = Object.keys(BANK_MAP).find((k) => key.includes(k))
  const { bg, fg } = match ? BANK_MAP[match] : { bg: '#9e9e9e', fg: '#ffffff' }
  const letter = (name.trim()[0] || '?').toUpperCase()

  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-label={name}>
      <rect x="1" y="1" width="38" height="38" rx="9" fill={bg} />
      <text
        x="20"
        y="20"
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="system-ui, sans-serif"
        fontSize="18"
        fontWeight={700}
        fill={fg}
      >
        {letter}
      </text>
    </svg>
  )
}