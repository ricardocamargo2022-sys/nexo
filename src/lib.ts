const brlFmt = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

export function brl(cents: number) {
  return brlFmt.format(cents / 100)
}

/** "1.234,56" / "1234.56" / 1234.56 -> centavos */
export function toCents(input: string | number): number {
  if (typeof input === 'number') return Math.round(input * 100)
  const clean = input.replace(/[^\d,.-]/g, '').trim()
  if (!clean) return 0
  let normalized: string
  if (clean.includes(',')) {
    normalized = clean.replace(/\./g, '').replace(',', '.')
  } else {
    normalized = clean
  }
  const n = Number(normalized)
  return Number.isFinite(n) ? Math.round(n * 100) : 0
}

export function todayISO(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** yyyy-MM do mês atual */
export function monthKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function addMonths(key: string, delta: number): string {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return monthKey(d)
}

const MONTHS = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
]

export function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number)
  return `${MONTHS[m - 1]} ${y}`
}

export function dateLabel(iso: string): string {
  const [, m, d] = iso.split('-').map(Number)
  return `${String(d).padStart(2, '0')} ${MONTHS[m - 1]}`
}

/** avança um mês numa data ISO (yyyy-MM-dd), ajustando o dia se o mês for menor */
export function addOneMonthISO(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const next = new Date(y, m, 1) // m é 1-based → vira o mês seguinte
  const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()
  const day = Math.min(d, lastDay)
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}
