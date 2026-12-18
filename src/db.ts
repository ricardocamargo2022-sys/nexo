import Dexie, { type Table } from 'dexie'

export type TxType = 'income' | 'expense'

export interface Category {
  id?: number
  name: string
  icon: string
  color: string
  type: TxType
}

export interface Transaction {
  id?: number
  type: TxType
  /** valor em centavos (evita erro de ponto flutuante) */
  amount: number
  /** data no formato yyyy-MM-dd */
  date: string
  categoryId: number
  note?: string
  createdAt: number
  /** conta associada (opcional) */
  accountId?: number
}

export interface Budget {
  id?: number
  categoryId: number
  /** mês no formato yyyy-MM */
  month: string
  /** limite em centavos */
  limit: number
}

export interface Goal {
  id?: number
  name: string
  /** meta em centavos */
  target: number
  /** guardado em centavos */
  saved: number
  deadline?: string
}

export interface Recurring {
  id?: number
  type: TxType
  /** valor em centavos */
  amount: number
  categoryId: number
  /** descrição, ex.: "Crédito Pessoal 211" */
  label: string
  /** próxima data de vencimento (yyyy-MM-dd) */
  nextDue: string
  /** total de parcelas (null = recorrente indefinido) */
  total: number | null
  /** número da próxima parcela a gerar */
  nextNumber: number | null
  /** parcelas restantes a gerar (null = indefinido) */
  remaining: number | null
  active: boolean
  createdAt: number
}

export interface Card {
  id?: number
  name: string
  /** saldo devedor atual em centavos */
  balance: number
}

export interface Account {
  id?: number
  name: string
  type: 'checking' | 'savings' | 'cash' | 'investment' | 'other'
  /** saldo inicial em centavos (o que já existia antes de usar o app) */
  initialBalance: number
}

export interface Transfer {
  id?: number
  /** origem: conta ou cartão (um deles) */
  fromAccountId?: number
  fromCardId?: number
  /** destino: conta ou cartão (um deles) */
  toAccountId?: number
  toCardId?: number
  amount: number
  date: string
  note?: string
  createdAt: number
}

export const ACCOUNT_TYPES = [
  { value: 'checking', label: 'Conta corrente' },
  { value: 'savings', label: 'Poupança' },
  { value: 'cash', label: 'Dinheiro' },
  { value: 'investment', label: 'Investimento' },
  { value: 'other', label: 'Outro' },
] as const

class NexoDB extends Dexie {
  categories!: Table<Category, number>
  transactions!: Table<Transaction, number>
  budgets!: Table<Budget, number>
  goals!: Table<Goal, number>
  recurring!: Table<Recurring, number>
  cards!: Table<Card, number>
  accounts!: Table<Account, number>
  transfers!: Table<Transfer, number>

  constructor() {
    super('nexo-db')
    this.version(1).stores({
      categories: '++id, name, type',
      transactions: '++id, date, categoryId, type',
      budgets: '++id, month, categoryId',
      goals: '++id',
    })
    this.version(2).stores({
      categories: '++id, name, type',
      transactions: '++id, date, categoryId, type',
      budgets: '++id, month, categoryId',
      goals: '++id',
      recurring: '++id, active, nextDue, categoryId',
    })
    this.version(3).stores({
      categories: '++id, name, type',
      transactions: '++id, date, categoryId, type',
      budgets: '++id, month, categoryId',
      goals: '++id',
      recurring: '++id, active, nextDue, categoryId',
      cards: '++id, name',
    })
    this.version(4).stores({
      categories: '++id, name, type',
      transactions: '++id, date, categoryId, type, accountId',
      budgets: '++id, month, categoryId',
      goals: '++id',
      recurring: '++id, active, nextDue, categoryId',
      cards: '++id, name',
      accounts: '++id, name',
      transfers: '++id, date',
    })
  }
}

export const db = new NexoDB()

export const DEFAULT_CATEGORIES: Omit<Category, 'id'>[] = [
  { name: 'Alimentação', icon: 'utensils', color: '#f59e0b', type: 'expense' },
  { name: 'Moradia', icon: 'home', color: '#6366f1', type: 'expense' },
  { name: 'Transporte', icon: 'car', color: '#0ea5e9', type: 'expense' },
  { name: 'Saúde', icon: 'heart', color: '#ef4444', type: 'expense' },
  { name: 'Lazer', icon: 'gamepad', color: '#a855f7', type: 'expense' },
  { name: 'Educação', icon: 'graduation', color: '#14b8a6', type: 'expense' },
  { name: 'Outros', icon: 'more', color: '#64748b', type: 'expense' },
  { name: 'Parcela do empréstimo', icon: 'receipt', color: '#f97316', type: 'expense' },
  { name: 'Juros do empréstimo', icon: 'percent', color: '#ef4444', type: 'expense' },
  { name: 'Cartão de crédito', icon: 'credit', color: '#6366f1', type: 'expense' },
  { name: 'Taxas e impostos', icon: 'receipt', color: '#64748b', type: 'expense' },
  { name: 'Reembolsos', icon: 'more', color: '#ef4444', type: 'expense' },
  { name: 'Salário', icon: 'wallet', color: '#10b981', type: 'income' },
  { name: 'Vendas — Infoprodutos', icon: 'dollar', color: '#10b981', type: 'income' },
  { name: 'Freelance', icon: 'briefcase', color: '#22c55e', type: 'income' },
  { name: 'Investimentos', icon: 'trending', color: '#84cc16', type: 'income' },
  { name: 'Empréstimo recebido', icon: 'wallet', color: '#22c55e', type: 'income' },
  { name: 'Outras receitas', icon: 'more', color: '#64748b', type: 'income' },
]

export async function seedIfEmpty() {
  const count = await db.categories.count()
  if (count === 0) {
    await db.categories.bulkAdd(DEFAULT_CATEGORIES)
  }
}

export const ICON_OPTIONS = [
  'utensils',
  'home',
  'car',
  'heart',
  'gamepad',
  'graduation',
  'more',
  'wallet',
  'briefcase',
  'trending',
  'dollar',
  'receipt',
  'credit',
  'percent',
] as const

export const COLOR_OPTIONS = [
  '#f59e0b',
  '#6366f1',
  '#0ea5e9',
  '#ef4444',
  '#a855f7',
  '#14b8a6',
  '#10b981',
  '#22c55e',
  '#f97316',
  '#ec4899',
  '#64748b',
] as const
