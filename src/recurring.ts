import { db } from './db'
import { addOneMonthISO, todayISO } from './lib'

/**
 * Gera os lançamentos das recorrências cujo vencimento já chegou
 * (data <= hoje), avançando mês a mês até ficar em dia.
 */
export async function processRecurring() {
  const list = await db.recurring.toArray()
  const today = todayISO()

  for (const r of list) {
    if (!r.active) continue

    let due = r.nextDue
    let changed = false

    while (due <= today && (r.remaining == null || r.remaining > 0)) {
      const note =
        r.nextNumber != null && r.total != null
          ? `${r.label} · parcela ${r.nextNumber}/${r.total}`
          : r.label

      await db.transactions.add({
        type: r.type,
        amount: r.amount,
        date: due,
        categoryId: r.categoryId,
        note,
        createdAt: Date.now(),
      })

      r.nextNumber = r.nextNumber != null ? r.nextNumber + 1 : null
      r.remaining = r.remaining != null ? r.remaining - 1 : null
      due = addOneMonthISO(due)
      changed = true
    }

    if (changed) {
      r.nextDue = due
      if (r.remaining != null && r.remaining <= 0) r.active = false
      await db.recurring.put(r)
    }
  }
}

export interface LoanPreset {
  label: string
  amount: number
  nextDue: string
  nextNumber: number
  total: number
  remaining: number
}

/** Empréstimos do utilizador (valores em centavos) */
export const LOAN_PRESETS: LoanPreset[] = []
