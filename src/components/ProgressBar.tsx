export function ProgressBar({ percent, label }: { percent: number; label?: string }) {
  const clamped = Math.max(0, Math.min(100, percent))
  const color = clamped >= 90 ? '#cf1322' : clamped >= 60 ? '#fa8c16' : '#52c41a'
  return (
    <div style={styles.wrap}>
      {label && (
        <div style={styles.labelRow}>
          <span style={styles.label}>{label}</span>
          <span style={styles.pct}>{clamped.toFixed(0)}%</span>
        </div>
      )}
      <div style={styles.track}>
        <div style={{ ...styles.fill, width: `${clamped}%`, background: color }} />
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  wrap: { marginTop: 10, display: 'flex', flexDirection: 'column', gap: 4 },
  labelRow: { display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#888' },
  label: {},
  pct: { fontWeight: 600, color: '#555' },
  track: { height: 8, borderRadius: 999, background: '#eee', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 999, transition: 'width .3s ease' },
}