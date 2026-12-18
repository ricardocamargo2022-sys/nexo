import { useEffect, useMemo, useRef, useState } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  PieChart as PieChartIcon,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
} from 'recharts'
import {
  Briefcase,
  Car,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  DollarSign,
  Download,
  Gamepad2,
  GraduationCap,
  HeartPulse,
  Home,
  List,
  MoreHorizontal,
  Percent,
  PieChart,
  Plus,
  Receipt,
  Settings,
  Smartphone,
  Tag,
  Target,
  Trash2,
  TrendingUp,
  Upload,
  Utensils,
  Wallet,
  X,
} from 'lucide-react'
import { ACCOUNT_TYPES, COLOR_OPTIONS, ICON_OPTIONS, db, seedIfEmpty } from './db'
import type { Account, Budget, Card, Category, Goal, Recurring, Transaction, Transfer, TxType } from './db'
import { addMonths, brl, dateLabel, monthKey, monthLabel, toCents, todayISO } from './lib'
import { LOAN_PRESETS, processRecurring } from './recurring'
import { CARD_PRESETS } from './cards'

const ICONS: Record<string, ComponentType<{ size?: number; className?: string }>> = {
  utensils: Utensils,
  home: Home,
  car: Car,
  heart: HeartPulse,
  gamepad: Gamepad2,
  graduation: GraduationCap,
  more: MoreHorizontal,
  wallet: Wallet,
  briefcase: Briefcase,
  trending: TrendingUp,
  dollar: DollarSign,
  receipt: Receipt,
  credit: CreditCard,
  percent: Percent,
}

function Icon({ name, size = 18, className = '' }: { name: string; size?: number; className?: string }) {
  const C = ICONS[name] ?? MoreHorizontal
  return <C size={size} className={className} />
}

const CARD = 'rounded-3xl border border-white/[0.06] bg-zinc-950/70 shadow-[0_8px_30px_rgba(0,0,0,0.45)] backdrop-blur'
const INPUT =
  'w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 outline-none transition focus:border-emerald-400/60 focus:bg-white/[0.05]'
const LABEL = 'mb-1 block text-[11px] font-medium uppercase tracking-wider text-zinc-500'

type Tab = 'home' | 'tx' | 'budget' | 'more'

export default function App() {
  useEffect(() => {
    ;(async () => {
      await seedIfEmpty()
      await processRecurring()
    })()
  }, [])

  const [tab, setTab] = useState<Tab>('home')
  const [month, setMonth] = useState(monthKey())
  const [txModal, setTxModal] = useState<{ open: boolean; tx?: Transaction }>({ open: false })
  const [goalModal, setGoalModal] = useState<{ open: boolean; goal?: Goal }>({ open: false })
  const [catModal, setCatModal] = useState<{ open: boolean; cat?: Category }>({ open: false })
  const [recModal, setRecModal] = useState<{ open: boolean; rec?: Recurring }>({ open: false })
  const [cardModal, setCardModal] = useState<{ open: boolean; card?: Card }>({ open: false })
  const [accountModal, setAccountModal] = useState<{ open: boolean; account?: Account }>({ open: false })
  const [transferModal, setTransferModal] = useState<{ open: boolean; transfer?: Transfer }>({ open: false })
  const [installEvt, setInstallEvt] = useState<Event | null>(null)
  const importRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault()
      setInstallEvt(e)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const categories = useLiveQuery(() => db.categories.toArray(), []) ?? []
  const transactions = useLiveQuery(() => db.transactions.orderBy('date').reverse().toArray(), []) ?? []
  const budgets = useLiveQuery(() => db.budgets.toArray(), []) ?? []
  const goals = useLiveQuery(() => db.goals.toArray(), []) ?? []
  const recurrings = useLiveQuery(() => db.recurring.toArray(), []) ?? []
  const cards = useLiveQuery(() => db.cards.toArray(), []) ?? []
  const accounts = useLiveQuery(() => db.accounts.toArray(), []) ?? []
  const transfers = useLiveQuery(() => db.transfers.toArray(), []) ?? []

  const accountBalances = useMemo(() => {
    const map: Record<number, number> = {}
    for (const a of accounts) {
      if (a.id == null) continue
      let bal = a.initialBalance
      for (const t of transactions) {
        if (t.accountId === a.id) bal += t.type === 'income' ? t.amount : -t.amount
      }
      for (const tr of transfers) {
        if (tr.toAccountId === a.id) bal += tr.amount
        if (tr.fromAccountId === a.id) bal -= tr.amount
      }
      map[a.id] = bal
    }
    return map
  }, [accounts, transactions, transfers])

  const cardBalances = useMemo(() => {
    const map: Record<number, number> = {}
    for (const c of cards) {
      if (c.id == null) continue
      let bal = c.balance
      for (const tr of transfers) {
        if (tr.fromCardId === c.id) bal += tr.amount
        if (tr.toCardId === c.id) bal -= tr.amount
      }
      map[c.id] = bal
    }
    return map
  }, [cards, transfers])

  const cardTotal = cards.reduce((s, c) => s + (c.id != null ? cardBalances[c.id] ?? c.balance : 0), 0)
  const accountTotal = accounts.reduce((s, a) => s + (a.id != null ? accountBalances[a.id] ?? a.initialBalance : 0), 0)

  const catMap = useMemo(() => {
    const map: Record<number, Category> = {}
    categories.forEach((c) => {
      if (c.id != null) map[c.id] = c
    })
    return map
  }, [categories])

  const balance = transactions.reduce(
    (s, t) => s + (t.type === 'income' ? t.amount : -t.amount),
    0,
  )

  const monthTx = useMemo(
    () => transactions.filter((t) => t.date.startsWith(month)),
    [transactions, month],
  )
  const monthIncome = monthTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0)
  const monthExpense = monthTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0)

  const expenseByCat = useMemo(() => {
    const map: Record<number, number> = {}
    for (const t of monthTx) {
      if (t.type === 'expense') map[t.categoryId] = (map[t.categoryId] ?? 0) + t.amount
    }
    return map
  }, [monthTx])

  const pieData = useMemo(() => {
    return Object.entries(expenseByCat)
      .map(([id, cents]) => {
        const cat = catMap[Number(id)]
        return {
          name: cat?.name ?? 'Sem categoria',
          value: cents / 100,
          color: cat?.color ?? '#64748b',
        }
      })
      .filter((d) => d.value > 0)
      .sort((a, b) => b.value - a.value)
  }, [expenseByCat, catMap])

  async function exportData() {
    const payload = {
      app: 'nexo',
      version: 1,
      exportedAt: new Date().toISOString(),
      categories: await db.categories.toArray(),
      transactions: await db.transactions.toArray(),
      budgets: await db.budgets.toArray(),
      goals: await db.goals.toArray(),
      recurring: await db.recurring.toArray(),
      cards: await db.cards.toArray(),
      accounts: await db.accounts.toArray(),
      transfers: await db.transfers.toArray(),
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `nexo-backup-${todayISO()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function importData(file: File) {
    try {
      const data = JSON.parse(await file.text())
      await db.transaction(
        'rw',
        [
          db.categories,
          db.transactions,
          db.budgets,
          db.goals,
          db.recurring,
          db.cards,
          db.accounts,
          db.transfers,
        ],
        async () => {
          await db.categories.clear()
          await db.transactions.clear()
          await db.budgets.clear()
          await db.goals.clear()
          await db.recurring.clear()
          await db.cards.clear()
          await db.accounts.clear()
          await db.transfers.clear()
          if (Array.isArray(data.categories) && data.categories.length) await db.categories.bulkPut(data.categories)
          if (Array.isArray(data.transactions) && data.transactions.length) await db.transactions.bulkPut(data.transactions)
          if (Array.isArray(data.budgets) && data.budgets.length) await db.budgets.bulkPut(data.budgets)
          if (Array.isArray(data.goals) && data.goals.length) await db.goals.bulkPut(data.goals)
          if (Array.isArray(data.recurring) && data.recurring.length) await db.recurring.bulkPut(data.recurring)
          if (Array.isArray(data.cards) && data.cards.length) await db.cards.bulkPut(data.cards)
          if (Array.isArray(data.accounts) && data.accounts.length) await db.accounts.bulkPut(data.accounts)
          if (Array.isArray(data.transfers) && data.transfers.length) await db.transfers.bulkPut(data.transfers)
        },
      )
      await seedIfEmpty()
    } catch {
      alert('Arquivo inválido. Use um backup exportado pelo Nexo.')
    }
  }

  async function installApp() {
    if (!installEvt) return
    // @ts-expect-error prompt existe no BeforeInstallPromptEvent
    installEvt.prompt()
    setInstallEvt(null)
  }

  async function loadLoanPresets() {
    let cat = await db.categories.where('name').equals('Parcela do empréstimo').first()
    if (!cat) {
      const id = await db.categories.add({
        name: 'Parcela do empréstimo',
        icon: 'receipt',
        color: '#f97316',
        type: 'expense',
      })
      cat = { id, name: 'Parcela do empréstimo', icon: 'receipt', color: '#f97316', type: 'expense' }
    }
    const existing = await db.recurring.toArray()
    const labels = new Set(existing.map((r) => r.label))
    for (const p of LOAN_PRESETS) {
      if (labels.has(p.label)) continue
      await db.recurring.add({
        type: 'expense',
        amount: p.amount,
        categoryId: cat.id!,
        label: p.label,
        nextDue: p.nextDue,
        total: p.total,
        nextNumber: p.nextNumber,
        remaining: p.remaining,
        active: true,
        createdAt: Date.now(),
      })
    }
    await processRecurring()
  }

  async function loadCardPresets() {
    const existing = await db.cards.toArray()
    const names = new Set(existing.map((c) => c.name))
    for (const p of CARD_PRESETS) {
      if (names.has(p.name)) continue
      await db.cards.add({ name: p.name, balance: p.balance })
    }
  }

  return (
    <div className="relative mx-auto flex min-h-screen max-w-md flex-col bg-black text-zinc-100">
      <div className="pointer-events-none fixed inset-x-0 top-0 -z-10 mx-auto h-96 max-w-md bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.16),transparent_65%)]" />

      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-black/70 px-4 py-3 backdrop-blur-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-sm font-black text-black shadow-lg shadow-emerald-500/20">
              N
            </div>
            <div>
              <p className="text-base font-semibold leading-none tracking-tight text-white">Nexo</p>
              <p className="mt-0.5 text-[11px] text-zinc-500">finanças pessoais</p>
            </div>
          </div>
          {installEvt && (
            <button
              onClick={installApp}
              className="flex items-center gap-1 rounded-full bg-emerald-400 px-3 py-1.5 text-xs font-semibold text-black"
            >
              <Smartphone size={14} /> Instalar
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 px-4 pb-4">
        {tab === 'home' && (
          <HomeTab
            month={month}
            setMonth={setMonth}
            balance={balance}
            monthIncome={monthIncome}
            monthExpense={monthExpense}
            cardTotal={cardTotal}
            accountTotal={accountTotal}
            pieData={pieData}
            transactions={transactions}
            catMap={catMap}
            onEdit={(tx) => setTxModal({ open: true, tx })}
            onDelete={(id) => db.transactions.delete(id)}
            onGoTx={() => setTab('tx')}
          />
        )}
        {tab === 'tx' && (
          <TxTab
            transactions={transactions}
            catMap={catMap}
            onEdit={(tx) => setTxModal({ open: true, tx })}
            onDelete={(id) => db.transactions.delete(id)}
          />
        )}
        {tab === 'budget' && (
          <BudgetTab
            month={month}
            setMonth={setMonth}
            categories={categories}
            transactions={transactions}
            budgets={budgets}
          />
        )}
        {tab === 'more' && (
          <MoreTab
            categories={categories}
            goals={goals}
            onNewCategory={() => setCatModal({ open: true })}
            onEditCategory={(cat) => setCatModal({ open: true, cat })}
            onDeleteCategory={(id) => db.categories.delete(id)}
            onNewGoal={() => setGoalModal({ open: true })}
            onEditGoal={(goal) => setGoalModal({ open: true, goal })}
            onDeleteGoal={(id) => db.goals.delete(id)}
            recurrings={recurrings}
            onNewRecurring={() => setRecModal({ open: true })}
            onEditRecurring={(rec) => setRecModal({ open: true, rec })}
            onDeleteRecurring={(id) => db.recurring.delete(id)}
            onToggleRecurring={(r) => db.recurring.update(r.id!, { active: !r.active })}
            onLoadLoans={loadLoanPresets}
            cards={cards}
            onNewCard={() => setCardModal({ open: true })}
            onEditCard={(card) => setCardModal({ open: true, card })}
            onDeleteCard={(id) => db.cards.delete(id)}
            onLoadCards={loadCardPresets}
            accounts={accounts}
            transfers={transfers}
            accountBalances={accountBalances}
            cardBalances={cardBalances}
            onNewAccount={() => setAccountModal({ open: true })}
            onEditAccount={(account) => setAccountModal({ open: true, account })}
            onDeleteAccount={(id) => db.accounts.delete(id)}
            onNewTransfer={() => setTransferModal({ open: true })}
            onDeleteTransfer={(id) => db.transfers.delete(id)}
            onExport={exportData}
            onImportClick={() => importRef.current?.click()}
            onInstall={installApp}
            canInstall={!!installEvt}
          />
        )}
      </main>

      <input
        ref={importRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) importData(f)
          e.target.value = ''
        }}
      />

      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-40 mx-auto flex max-w-md justify-end px-4">
        <button
          onClick={() => setTxModal({ open: true })}
          aria-label="Novo lançamento"
          className="pointer-events-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-400 text-black shadow-lg shadow-emerald-500/30 transition active:scale-95"
        >
          <Plus size={26} />
        </button>
      </div>

      <nav className="fixed bottom-0 left-1/2 z-30 w-full max-w-md -translate-x-1/2 border-t border-white/[0.06] bg-black/80 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
        <div className="flex items-stretch justify-around">
          <NavBtn active={tab === 'home'} onClick={() => setTab('home')} icon={<Home size={20} />} label="Início" />
          <NavBtn active={tab === 'tx'} onClick={() => setTab('tx')} icon={<List size={20} />} label="Lançamentos" />
          <NavBtn active={tab === 'budget'} onClick={() => setTab('budget')} icon={<PieChart size={20} />} label="Orçamento" />
          <NavBtn active={tab === 'more'} onClick={() => setTab('more')} icon={<Settings size={20} />} label="Mais" />
        </div>
      </nav>

      {txModal.open && (
        <TxModal tx={txModal.tx} categories={categories} accounts={accounts} onClose={() => setTxModal({ open: false })} />
      )}
      {goalModal.open && <GoalModal goal={goalModal.goal} onClose={() => setGoalModal({ open: false })} />}
      {catModal.open && <CategoryModal cat={catModal.cat} onClose={() => setCatModal({ open: false })} />}
      {recModal.open && (
        <RecurringModal rec={recModal.rec} categories={categories} onClose={() => setRecModal({ open: false })} />
      )}
      {cardModal.open && <CardModal card={cardModal.card} onClose={() => setCardModal({ open: false })} />}
      {accountModal.open && (
        <AccountModal account={accountModal.account} onClose={() => setAccountModal({ open: false })} />
      )}
      {transferModal.open && (
        <TransferModal accounts={accounts} cards={cards} onClose={() => setTransferModal({ open: false })} />
      )}
    </div>
  )
}

/* ---------------- Navegação inferior ---------------- */

function NavBtn({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean
  onClick: () => void
  icon: ReactNode
  label: string
}) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition-colors ${
        active ? 'text-emerald-400' : 'text-zinc-500'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  )
}

/* ---------------- Início ---------------- */

function MonthNav({ month, setMonth }: { month: string; setMonth: (m: string) => void }) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-white/[0.06] bg-white/[0.03] px-2 py-1.5">
      <button
        onClick={() => setMonth(addMonths(month, -1))}
        className="rounded-lg p-1.5 text-zinc-400 active:bg-white/5"
        aria-label="Mês anterior"
      >
        <ChevronLeft size={18} />
      </button>
      <span className="text-sm font-medium capitalize text-zinc-200">{monthLabel(month)}</span>
      <button
        onClick={() => setMonth(addMonths(month, 1))}
        className="rounded-lg p-1.5 text-zinc-400 active:bg-white/5"
        aria-label="Próximo mês"
      >
        <ChevronRight size={18} />
      </button>
    </div>
  )
}

function HomeTab(props: {
  month: string
  setMonth: (m: string) => void
  balance: number
  monthIncome: number
  monthExpense: number
  cardTotal: number
  accountTotal: number
  pieData: { name: string; value: number; color: string }[]
  transactions: Transaction[]
  catMap: Record<number, Category>
  onEdit: (tx: Transaction) => void
  onDelete: (id: number) => void
  onGoTx: () => void
}) {
  const { month, setMonth, balance, monthIncome, monthExpense, cardTotal, accountTotal, pieData, transactions, catMap, onEdit, onDelete, onGoTx } = props
  const recent = transactions.slice(0, 5)

  return (
    <div className="space-y-4 pt-5">
      <h1 className="text-2xl font-semibold tracking-tight text-white">Início</h1>

      <MonthNav month={month} setMonth={setMonth} />

      <section className="relative overflow-hidden rounded-3xl border border-emerald-400/15 bg-gradient-to-br from-emerald-500/15 via-zinc-900 to-zinc-950 p-5 shadow-2xl shadow-black/50">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-emerald-400/10 blur-3xl" />
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-emerald-300/70">Saldo total</p>
        <p className={`mt-1.5 text-4xl font-semibold tracking-tight ${balance < 0 ? 'text-rose-300' : 'text-white'}`}>
          {brl(balance)}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-3">
            <p className="text-[11px] uppercase tracking-wider text-zinc-500">Receitas do mês</p>
            <p className="mt-1 font-semibold text-emerald-400">{brl(monthIncome)}</p>
          </div>
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-3">
            <p className="text-[11px] uppercase tracking-wider text-zinc-500">Despesas do mês</p>
            <p className="mt-1 font-semibold text-rose-400">{brl(monthExpense)}</p>
          </div>
        </div>
        {accountTotal !== 0 && (
          <div className="mt-3 flex items-center justify-between rounded-2xl border border-white/[0.06] bg-white/[0.03] px-3 py-2 text-xs">
            <span className="text-zinc-400">Saldo em contas</span>
            <span className={`font-semibold ${accountTotal < 0 ? 'text-rose-300' : 'text-emerald-300'}`}>{brl(accountTotal)}</span>
          </div>
        )}
        {cardTotal > 0 && (
          <div className="mt-3 flex items-center justify-between rounded-2xl border border-white/[0.06] bg-white/[0.03] px-3 py-2 text-xs">
            <span className="text-zinc-400">Dívida em cartões</span>
            <span className="font-semibold text-rose-300">{brl(cardTotal)}</span>
          </div>
        )}
      </section>

      <section className={`${CARD} p-4`}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-medium text-zinc-300">Gastos por categoria</h2>
          <span className="text-[11px] text-zinc-600">{monthLabel(month)}</span>
        </div>
        {pieData.length === 0 ? (
          <EmptyHint text="Sem despesas neste mês. Adiciona um lançamento para ver o gráfico." />
        ) : (
          <div className="flex items-center gap-3">
            <div className="h-36 w-36 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChartIcon>
                  <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={38} outerRadius={64} paddingAngle={2} stroke="none">
                    {pieData.map((d, i) => (
                      <Cell key={i} fill={d.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: '#09090b',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: 12,
                      color: '#fff',
                      fontSize: 12,
                    }}
                    formatter={(value) => brl(Math.round(Number(value) * 100))}
                  />
                </PieChartIcon>
              </ResponsiveContainer>
            </div>
            <ul className="min-w-0 flex-1 space-y-1.5">
              {pieData.slice(0, 5).map((d) => (
                <li key={d.name} className="flex items-center gap-2 text-xs">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color }} />
                  <span className="truncate text-zinc-400">{d.name}</span>
                  <span className="ml-auto font-medium text-zinc-200">{brl(Math.round(d.value * 100))}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className={`${CARD} p-4`}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-medium text-zinc-300">Últimos lançamentos</h2>
          <button onClick={onGoTx} className="text-xs font-semibold text-emerald-400">
            Ver todos
          </button>
        </div>
        {recent.length === 0 ? (
          <EmptyHint text="Ainda não tens lançamentos. Toca no + para começar." />
        ) : (
          <ul className="divide-y divide-white/[0.05]">
            {recent.map((t) => (
              <TxItem key={t.id} tx={t} cat={catMap[t.categoryId]} onEdit={onEdit} onDelete={onDelete} compact />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function EmptyHint({ text }: { text: string }) {
  return <p className="py-6 text-center text-xs text-zinc-600">{text}</p>
}

/* ---------------- Item de lançamento ---------------- */

function TxItem({
  tx,
  cat,
  onEdit,
  onDelete,
  compact = false,
}: {
  tx: Transaction
  cat?: Category
  onEdit: (tx: Transaction) => void
  onDelete: (id: number) => void
  compact?: boolean
}) {
  const color = cat?.color ?? '#64748b'
  return (
    <li className="flex items-center gap-3 py-2.5">
      <button onClick={() => onEdit(tx)} className="flex min-w-0 flex-1 items-center gap-3 text-left" title="Editar">
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
          style={{ background: `${color}20`, color }}
        >
          <Icon name={cat?.icon ?? 'more'} size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-zinc-100">{cat?.name ?? 'Sem categoria'}</span>
          <span className="block truncate text-[11px] text-zinc-500">
            {dateLabel(tx.date)}
            {tx.note ? ` · ${tx.note}` : ''}
          </span>
        </span>
        <span className={`shrink-0 text-sm font-semibold ${tx.type === 'income' ? 'text-emerald-400' : 'text-zinc-100'}`}>
          {tx.type === 'income' ? '+' : '−'}
          {brl(tx.amount)}
        </span>
      </button>
      {!compact && (
        <button
          onClick={() => tx.id != null && onDelete(tx.id)}
          className="rounded-lg p-2 text-zinc-600 transition active:bg-rose-500/10 active:text-rose-400"
          aria-label="Excluir"
        >
          <Trash2 size={16} />
        </button>
      )}
    </li>
  )
}

/* ---------------- Lançamentos ---------------- */

function TxTab({
  transactions,
  catMap,
  onEdit,
  onDelete,
}: {
  transactions: Transaction[]
  catMap: Record<number, Category>
  onEdit: (tx: Transaction) => void
  onDelete: (id: number) => void
}) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | TxType>('all')

  const filtered = transactions.filter((t) => {
    if (filter !== 'all' && t.type !== filter) return false
    if (!query.trim()) return true
    const q = query.toLowerCase()
    const cat = catMap[t.categoryId]
    return (
      (cat?.name ?? '').toLowerCase().includes(q) ||
      (t.note ?? '').toLowerCase().includes(q) ||
      t.date.includes(q)
    )
  })

  return (
    <div className="space-y-3 pt-5">
      <h1 className="text-2xl font-semibold tracking-tight text-white">Lançamentos</h1>

      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Buscar por categoria, nota ou data…"
        className={INPUT}
      />

      <div className="flex gap-2">
        {(
          [
            ['all', 'Todos'],
            ['expense', 'Despesas'],
            ['income', 'Receitas'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              filter === key
                ? 'bg-emerald-400 text-black'
                : 'border border-white/10 bg-white/[0.03] text-zinc-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <section className={`${CARD} p-3`}>
        {filtered.length === 0 ? (
          <EmptyHint text="Nenhum lançamento encontrado." />
        ) : (
          <ul className="divide-y divide-white/[0.05]">
            {filtered.map((t) => (
              <TxItem key={t.id} tx={t} cat={catMap[t.categoryId]} onEdit={onEdit} onDelete={onDelete} />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

/* ---------------- Orçamento ---------------- */

function BudgetTab({
  month,
  setMonth,
  categories,
  transactions,
  budgets,
}: {
  month: string
  setMonth: (m: string) => void
  categories: Category[]
  transactions: Transaction[]
  budgets: Budget[]
}) {
  const expenseCats = categories.filter((c) => c.type === 'expense')
  const spentByCat: Record<number, number> = {}
  for (const t of transactions) {
    if (t.type === 'expense' && t.date.startsWith(month)) {
      spentByCat[t.categoryId] = (spentByCat[t.categoryId] ?? 0) + t.amount
    }
  }
  const totalLimit = budgets.filter((b) => b.month === month).reduce((s, b) => s + b.limit, 0)
  const totalSpent = Object.values(spentByCat).reduce((s, v) => s + v, 0)

  return (
    <div className="space-y-3 pt-5">
      <h1 className="text-2xl font-semibold tracking-tight text-white">Orçamento</h1>
      <MonthNav month={month} setMonth={setMonth} />

      <section className={`${CARD} p-4`}>
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium text-zinc-300">Total do mês</span>
          <span className="text-zinc-400">
            {brl(totalSpent)}
            {totalLimit > 0 && ` / ${brl(totalLimit)}`}
          </span>
        </div>
        {totalLimit > 0 && (
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className={`h-full rounded-full ${totalSpent > totalLimit ? 'bg-rose-500' : 'bg-emerald-400'}`}
              style={{ width: `${Math.min(100, (totalSpent / totalLimit) * 100)}%` }}
            />
          </div>
        )}
      </section>

      <section className="space-y-2">
        {expenseCats.map((cat) => {
          const budget = budgets.find((b) => b.categoryId === cat.id && b.month === month)
          const spent = spentByCat[cat.id!] ?? 0
          return <BudgetRow key={cat.id} cat={cat} spent={spent} budget={budget} month={month} />
        })}
      </section>

      <p className="px-1 text-[11px] text-zinc-600">
        Define um limite por categoria (ex.: Alimentação R$ 800). O progresso acompanha os lançamentos do mês.
      </p>
    </div>
  )
}

function BudgetRow({
  cat,
  spent,
  budget,
  month,
}: {
  cat: Category
  spent: number
  budget?: Budget
  month: string
}) {
  const [val, setVal] = useState(budget ? (budget.limit / 100).toFixed(2).replace('.', ',') : '')

  useEffect(() => {
    setVal(budget ? (budget.limit / 100).toFixed(2).replace('.', ',') : '')
  }, [budget?.limit])

  const limit = budget?.limit ?? 0
  const pct = limit > 0 ? (spent / limit) * 100 : 0

  async function save() {
    const cents = toCents(val)
    if (budget?.id) {
      if (cents <= 0) await db.budgets.delete(budget.id)
      else await db.budgets.update(budget.id, { limit: cents })
    } else if (cents > 0) {
      await db.budgets.add({ categoryId: cat.id!, month, limit: cents })
    }
  }

  return (
    <div className={`${CARD} p-4`}>
      <div className="flex items-center gap-3">
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
          style={{ background: `${cat.color}20`, color: cat.color }}
        >
          <Icon name={cat.icon} size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-zinc-100">{cat.name}</p>
          <p className="text-[11px] text-zinc-500">
            Gasto: {brl(spent)}
            {limit > 0 && ` · Limite: ${brl(limit)}`}
          </p>
        </div>
        <div className="flex w-24 items-center gap-1">
          <span className="text-xs text-zinc-600">R$</span>
          <input
            value={val}
            onChange={(e) => setVal(e.target.value)}
            onBlur={save}
            inputMode="decimal"
            placeholder="0,00"
            className="w-full rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1 text-right text-xs text-zinc-100 placeholder-zinc-600 outline-none focus:border-emerald-400/60"
          />
        </div>
      </div>
      {limit > 0 && (
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className={`h-full rounded-full ${pct > 100 ? 'bg-rose-500' : pct > 80 ? 'bg-amber-400' : 'bg-emerald-400'}`}
            style={{ width: `${Math.min(100, pct)}%` }}
          />
        </div>
      )}
    </div>
  )
}

/* ---------------- Mais ---------------- */

function MoreTab(props: {
  categories: Category[]
  goals: Goal[]
  onNewCategory: () => void
  onEditCategory: (c: Category) => void
  onDeleteCategory: (id: number) => void
  onNewGoal: () => void
  onEditGoal: (g: Goal) => void
  onDeleteGoal: (id: number) => void
  recurrings: Recurring[]
  onNewRecurring: () => void
  onEditRecurring: (r: Recurring) => void
  onDeleteRecurring: (id: number) => void
  onToggleRecurring: (r: Recurring) => void
  onLoadLoans: () => void
  cards: Card[]
  onNewCard: () => void
  onEditCard: (c: Card) => void
  onDeleteCard: (id: number) => void
  onLoadCards: () => void
  accounts: Account[]
  transfers: Transfer[]
  accountBalances: Record<number, number>
  cardBalances: Record<number, number>
  onNewAccount: () => void
  onEditAccount: (a: Account) => void
  onDeleteAccount: (id: number) => void
  onNewTransfer: () => void
  onDeleteTransfer: (id: number) => void
  onExport: () => void
  onImportClick: () => void
  onInstall: () => void
  canInstall: boolean
}) {
  const {
    categories,
    goals,
    onNewCategory,
    onEditCategory,
    onDeleteCategory,
    onNewGoal,
    onEditGoal,
    onDeleteGoal,
    recurrings,
    onNewRecurring,
    onEditRecurring,
    onDeleteRecurring,
    onToggleRecurring,
    onLoadLoans,
    cards,
    onNewCard,
    onEditCard,
    onDeleteCard,
    onLoadCards,
    accounts,
    transfers,
    accountBalances,
    cardBalances,
    onNewAccount,
    onEditAccount,
    onDeleteAccount,
    onNewTransfer,
    onDeleteTransfer,
    onExport,
    onImportClick,
    onInstall,
    canInstall,
  } = props

  return (
    <div className="space-y-6 pt-5">
      <h1 className="text-2xl font-semibold tracking-tight text-white">Mais</h1>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-medium text-zinc-300">
            <Target size={16} className="text-emerald-400" /> Metas
          </h2>
          <button onClick={onNewGoal} className="flex items-center gap-1 text-xs font-semibold text-emerald-400">
            <Plus size={14} /> Nova meta
          </button>
        </div>
        {goals.length === 0 ? (
          <div className={`${CARD} p-4 text-center text-xs text-zinc-600`}>
            Nenhuma meta ainda. Cria uma para acompanhar tua poupança.
          </div>
        ) : (
          <ul className="space-y-2">
            {goals.map((g) => {
              const pct = g.target > 0 ? Math.min(100, (g.saved / g.target) * 100) : 0
              return (
                <li key={g.id} className={`${CARD} p-4`}>
                  <div className="flex items-start justify-between gap-2">
                    <button className="min-w-0 flex-1 text-left" onClick={() => onEditGoal(g)}>
                      <p className="truncate text-sm font-medium text-zinc-100">{g.name}</p>
                      <p className="text-[11px] text-zinc-500">
                        {brl(g.saved)} de {brl(g.target)}
                        {g.deadline ? ` · até ${g.deadline}` : ''}
                      </p>
                    </button>
                    <button
                      onClick={() => g.id != null && onDeleteGoal(g.id)}
                      className="rounded-lg p-1.5 text-zinc-600 transition active:bg-rose-500/10 active:text-rose-400"
                      aria-label="Excluir meta"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div className="h-full rounded-full bg-emerald-400" style={{ width: `${pct}%` }} />
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-medium text-zinc-300">
            <Wallet size={16} className="text-emerald-400" /> Contas
          </h2>
          <div className="flex items-center gap-2">
            <button
              onClick={onNewTransfer}
              className="text-[11px] font-semibold text-zinc-400 underline decoration-dotted underline-offset-2"
            >
              Transferência
            </button>
            <button onClick={onNewAccount} className="flex items-center gap-1 text-xs font-semibold text-emerald-400">
              <Plus size={14} /> Nova
            </button>
          </div>
        </div>
        {accounts.length === 0 ? (
          <div className={`${CARD} p-4 text-center text-xs text-zinc-600`}>
            Nenhuma conta. Adiciona uma (banco, carteira…) para controlar o saldo.
          </div>
        ) : (
          <>
            <div className={`${CARD} mb-2 flex items-center justify-between p-4`}>
              <span className="text-xs text-zinc-400">Saldo em contas</span>
              <span
                className={`text-base font-semibold ${
                  accounts.reduce((s, a) => s + (a.id != null ? accountBalances[a.id] ?? a.initialBalance : 0), 0) < 0
                    ? 'text-rose-300'
                    : 'text-emerald-300'
                }`}
              >
                {brl(accounts.reduce((s, a) => s + (a.id != null ? accountBalances[a.id] ?? a.initialBalance : 0), 0))}
              </span>
            </div>
            <ul className="space-y-2">
              {accounts.map((a) => {
                const bal = a.id != null ? accountBalances[a.id] ?? a.initialBalance : a.initialBalance
                return (
                  <li key={a.id} className={`${CARD} flex items-center gap-3 p-4`}>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
                      <Wallet size={18} />
                    </span>
                    <button className="min-w-0 flex-1 text-left" onClick={() => onEditAccount(a)}>
                      <p className="truncate text-sm font-medium text-zinc-100">{a.name}</p>
                      <p className="text-[11px] text-zinc-500">
                        {ACCOUNT_TYPES.find((t) => t.value === a.type)?.label ?? 'Conta'}
                      </p>
                    </button>
                    <span className={`shrink-0 text-sm font-semibold ${bal < 0 ? 'text-rose-300' : 'text-emerald-300'}`}>
                      {brl(bal)}
                    </span>
                    <button
                      onClick={() => a.id != null && onDeleteAccount(a.id)}
                      className="rounded-lg p-1.5 text-zinc-600 transition active:bg-rose-500/10 active:text-rose-400"
                      aria-label="Excluir conta"
                    >
                      <Trash2 size={15} />
                    </button>
                  </li>
                )
              })}
            </ul>
          </>
        )}

        {transfers.length > 0 && (
          <div className="mt-3">
            <p className="mb-1.5 px-1 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Transferências</p>
            <ul className={`${CARD} divide-y divide-white/[0.05]`}>
              {transfers
                .slice()
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((tr) => {
                  const fromLabel =
                    tr.fromAccountId != null
                      ? accounts.find((a) => a.id === tr.fromAccountId)?.name
                      : cards.find((c) => c.id === tr.fromCardId)?.name
                  const toLabel =
                    tr.toAccountId != null
                      ? accounts.find((a) => a.id === tr.toAccountId)?.name
                      : cards.find((c) => c.id === tr.toCardId)?.name
                  return (
                    <li key={tr.id} className="flex items-center gap-3 px-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-zinc-200">
                          {fromLabel ?? '?'} → {toLabel ?? '?'}
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          {dateLabel(tr.date)}
                          {tr.note ? ` · ${tr.note}` : ''}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-zinc-200">{brl(tr.amount)}</span>
                      <button
                        onClick={() => tr.id != null && onDeleteTransfer(tr.id)}
                        className="rounded-lg p-1.5 text-zinc-600 transition active:bg-rose-500/10 active:text-rose-400"
                        aria-label="Excluir transferência"
                      >
                        <Trash2 size={14} />
                      </button>
                    </li>
                  )
                })}
            </ul>
          </div>
        )}
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-medium text-zinc-300">
            <CreditCard size={16} className="text-emerald-400" /> Cartões
          </h2>
          <div className="flex items-center gap-2">
            <button
              onClick={onLoadCards}
              className="text-[11px] font-semibold text-zinc-400 underline decoration-dotted underline-offset-2"
            >
              Carregar cartões
            </button>
            <button onClick={onNewCard} className="flex items-center gap-1 text-xs font-semibold text-emerald-400">
              <Plus size={14} /> Novo
            </button>
          </div>
        </div>
        {cards.length === 0 ? (
          <div className={`${CARD} p-4 text-center text-xs text-zinc-600`}>
            Nenhum cartão. Toca em “Carregar cartões” ou cria um.
          </div>
        ) : (
          <>
            <div className={`${CARD} mb-2 flex items-center justify-between p-4`}>
              <span className="text-xs text-zinc-400">Total de dívida nos cartões</span>
              <span className="text-base font-semibold text-rose-300">
                {brl(cards.reduce((s, c) => s + (c.id != null ? cardBalances[c.id] ?? c.balance : 0), 0))}
              </span>
            </div>
            <ul className="space-y-2">
              {cards
                .slice()
                .sort((a, b) => b.balance - a.balance)
                .map((c) => (
                  <li key={c.id} className={`${CARD} flex items-center gap-3 p-4`}>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-300">
                      <CreditCard size={18} />
                    </span>
                    <button className="min-w-0 flex-1 text-left" onClick={() => onEditCard(c)}>
                      <p className="truncate text-sm font-medium text-zinc-100">{c.name}</p>
                      <p className="text-[11px] text-zinc-500">saldo devedor</p>
                    </button>
                    <span className="shrink-0 text-sm font-semibold text-rose-300">
                      {brl(c.id != null ? cardBalances[c.id] ?? c.balance : c.balance)}
                    </span>
                    <button
                      onClick={() => c.id != null && onDeleteCard(c.id)}
                      className="rounded-lg p-1.5 text-zinc-600 transition active:bg-rose-500/10 active:text-rose-400"
                      aria-label="Excluir cartão"
                    >
                      <Trash2 size={15} />
                    </button>
                  </li>
                ))}
            </ul>
          </>
        )}
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-medium text-zinc-300">
            <Receipt size={16} className="text-emerald-400" /> Recorrentes
          </h2>
          <div className="flex items-center gap-2">
            <button
              onClick={onLoadLoans}
              className="text-[11px] font-semibold text-zinc-400 underline decoration-dotted underline-offset-2"
            >
              Carregar empréstimos
            </button>
            <button onClick={onNewRecurring} className="flex items-center gap-1 text-xs font-semibold text-emerald-400">
              <Plus size={14} /> Novo
            </button>
          </div>
        </div>
        {recurrings.length === 0 ? (
          <div className={`${CARD} p-4 text-center text-xs text-zinc-600`}>
            Nenhuma recorrência. Cria uma (ex.: parcela do empréstimo) ou toca em “Carregar empréstimos”.
          </div>
        ) : (
          <ul className="space-y-2">
            {recurrings
              .slice()
              .sort((a, b) => a.nextDue.localeCompare(b.nextDue))
              .map((r) => (
                <li key={r.id} className={`${CARD} p-4`}>
                  <div className="flex items-start justify-between gap-2">
                    <button className="min-w-0 flex-1 text-left" onClick={() => onEditRecurring(r)}>
                      <p className="truncate text-sm font-medium text-zinc-100">{r.label}</p>
                      <p className="text-[11px] text-zinc-500">
                        {brl(r.amount)} · próx. {dateLabel(r.nextDue)}
                        {r.remaining != null ? ` · restam ${r.remaining}` : ' · mensal'}
                        {r.active ? '' : ' · pausada'}
                      </p>
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => onToggleRecurring(r)}
                        className="rounded-lg border border-white/10 px-2 py-1 text-[10px] font-semibold text-zinc-400"
                      >
                        {r.active ? 'Pausar' : 'Ativar'}
                      </button>
                      <button
                        onClick={() => r.id != null && onDeleteRecurring(r.id)}
                        className="rounded-lg p-1.5 text-zinc-600 transition active:bg-rose-500/10 active:text-rose-400"
                        aria-label="Excluir recorrência"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
          </ul>
        )}
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-medium text-zinc-300">
            <Tag size={16} className="text-emerald-400" /> Categorias
          </h2>
          <button onClick={onNewCategory} className="flex items-center gap-1 text-xs font-semibold text-emerald-400">
            <Plus size={14} /> Nova categoria
          </button>
        </div>
        <ul className={`${CARD} p-1.5`}>
          {categories.map((c) => (
            <li key={c.id} className="flex items-center gap-3 px-2 py-2">
              <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => onEditCategory(c)}>
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                  style={{ background: `${c.color}20`, color: c.color }}
                >
                  <Icon name={c.icon} size={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-zinc-100">{c.name}</span>
                  <span className="block text-[11px] text-zinc-500">
                    {c.type === 'income' ? 'Receita' : 'Despesa'}
                  </span>
                </span>
              </button>
              <button
                onClick={() => c.id != null && onDeleteCategory(c.id)}
                className="rounded-lg p-1.5 text-zinc-600 transition active:bg-rose-500/10 active:text-rose-400"
                aria-label="Excluir categoria"
              >
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-medium text-zinc-300">Dados e backup</h2>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={onExport}
            className="flex items-center justify-center gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.03] px-3 py-3 text-xs font-semibold text-zinc-200 transition active:bg-white/[0.06]"
          >
            <Download size={16} className="text-emerald-400" /> Exportar
          </button>
          <button
            onClick={onImportClick}
            className="flex items-center justify-center gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.03] px-3 py-3 text-xs font-semibold text-zinc-200 transition active:bg-white/[0.06]"
          >
            <Upload size={16} className="text-emerald-400" /> Importar
          </button>
        </div>
        <p className="mt-2 text-[11px] text-zinc-600">
          Tudo fica guardado no teu aparelho. Exporta com frequência para não perder os dados.
        </p>
      </section>

      {canInstall && (
        <section>
          <button
            onClick={onInstall}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-400 px-4 py-3 text-sm font-semibold text-black transition active:scale-[0.99]"
          >
            <Smartphone size={18} /> Instalar o Nexo
          </button>
        </section>
      )}

      <footer className="pb-4 text-center text-[11px] text-zinc-700">Nexo · offline e privado — v1.0</footer>
    </div>
  )
}

/* ---------------- Modais ---------------- */

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div
        className="animate-slide-up max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-white/10 bg-zinc-950 p-5 text-zinc-100 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight text-white">{title}</h2>
          <button onClick={onClose} className="rounded-full p-1 text-zinc-500 transition hover:bg-white/5 hover:text-white" aria-label="Fechar">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

function TxModal({
  tx,
  categories,
  accounts,
  onClose,
}: {
  tx?: Transaction
  categories: Category[]
  accounts: Account[]
  onClose: () => void
}) {
  const [type, setType] = useState<TxType>(tx?.type ?? 'expense')
  const [categoryId, setCategoryId] = useState<number>(tx?.categoryId ?? 0)
  const [amount, setAmount] = useState(tx ? (tx.amount / 100).toFixed(2).replace('.', ',') : '')
  const [date, setDate] = useState(tx?.date ?? todayISO())
  const [note, setNote] = useState(tx?.note ?? '')
  const [accountId, setAccountId] = useState<number | ''>(tx?.accountId ?? '')

  const cats = categories.filter((c) => c.type === type)

  useEffect(() => {
    const list = categories.filter((c) => c.type === type)
    if (!list.some((c) => c.id === categoryId)) {
      setCategoryId(list[0]?.id ?? 0)
    }
  }, [type, categories, categoryId])

  async function save() {
    const cents = toCents(amount)
    if (cents <= 0 || !categoryId) return
    if (tx?.id) {
      await db.transactions.update(tx.id, {
        type,
        amount: cents,
        date,
        categoryId,
        note,
        accountId: accountId === '' ? undefined : accountId,
      })
    } else {
      await db.transactions.add({
        type,
        amount: cents,
        date,
        categoryId,
        note,
        createdAt: Date.now(),
        accountId: accountId === '' ? undefined : accountId,
      })
    }
    onClose()
  }

  return (
    <Sheet title={tx ? 'Editar lançamento' : 'Novo lançamento'} onClose={onClose}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-white/[0.04] p-1">
          <button
            onClick={() => setType('expense')}
            className={`rounded-xl py-2 text-sm font-semibold transition ${
              type === 'expense' ? 'bg-zinc-900 text-rose-400 shadow' : 'text-zinc-500'
            }`}
          >
            Despesa
          </button>
          <button
            onClick={() => setType('income')}
            className={`rounded-xl py-2 text-sm font-semibold transition ${
              type === 'income' ? 'bg-zinc-900 text-emerald-400 shadow' : 'text-zinc-500'
            }`}
          >
            Receita
          </button>
        </div>

        <div>
          <label className={LABEL}>Valor (R$)</label>
          <input
            autoFocus
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
            placeholder="0,00"
            className="w-full rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-3xl font-semibold tracking-tight text-white placeholder-zinc-700 outline-none transition focus:border-emerald-400/60"
          />
        </div>

        <div>
          <label className={LABEL}>Data</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={INPUT} />
        </div>

        <div>
          <label className={LABEL}>Categoria</label>
          <div className="grid grid-cols-3 gap-2">
            {cats.map((c) => {
              const active = c.id === categoryId
              return (
                <button
                  key={c.id}
                  onClick={() => setCategoryId(c.id!)}
                  className={`flex flex-col items-center gap-1 rounded-2xl border p-2 text-[11px] transition ${
                    active
                      ? 'border-emerald-400/60 bg-emerald-400/10 text-emerald-300'
                      : 'border-white/[0.08] bg-white/[0.02] text-zinc-400'
                  }`}
                >
                  <span
                    className="flex h-8 w-8 items-center justify-center rounded-full"
                    style={{ background: `${c.color}20`, color: c.color }}
                  >
                    <Icon name={c.icon} size={16} />
                  </span>
                  <span className="line-clamp-1">{c.name}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <label className={LABEL}>Conta (opcional)</label>
          <select
            value={accountId}
            onChange={(e) => setAccountId(e.target.value === '' ? '' : Number(e.target.value))}
            className={INPUT}
          >
            <option value="" className="bg-zinc-900">
              Sem conta
            </option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id} className="bg-zinc-900">
                {a.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={LABEL}>Nota (opcional)</label>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: mercado, farmácia…" className={INPUT} />
        </div>

        <button
          onClick={save}
          className="w-full rounded-2xl bg-emerald-400 py-3 text-sm font-semibold text-black transition active:scale-[0.99]"
        >
          {tx ? 'Salvar alterações' : 'Adicionar lançamento'}
        </button>
      </div>
    </Sheet>
  )
}

function GoalModal({ goal, onClose }: { goal?: Goal; onClose: () => void }) {
  const [name, setName] = useState(goal?.name ?? '')
  const [target, setTarget] = useState(goal ? (goal.target / 100).toFixed(2).replace('.', ',') : '')
  const [saved, setSaved] = useState(goal ? (goal.saved / 100).toFixed(2).replace('.', ',') : '')
  const [deadline, setDeadline] = useState(goal?.deadline ?? '')

  async function save() {
    const t = toCents(target)
    if (!name.trim() || t <= 0) return
    const s = toCents(saved)
    const data = { name: name.trim(), target: t, saved: s, deadline: deadline || undefined }
    if (goal?.id) await db.goals.update(goal.id, data)
    else await db.goals.add(data)
    onClose()
  }

  return (
    <Sheet title={goal ? 'Editar meta' : 'Nova meta'} onClose={onClose}>
      <div className="space-y-4">
        <div>
          <label className={LABEL}>Nome da meta</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Viagem, reserva de emergência…" className={INPUT} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL}>Objetivo (R$)</label>
            <input value={target} onChange={(e) => setTarget(e.target.value)} inputMode="decimal" placeholder="0,00" className={INPUT} />
          </div>
          <div>
            <label className={LABEL}>Já guardado (R$)</label>
            <input value={saved} onChange={(e) => setSaved(e.target.value)} inputMode="decimal" placeholder="0,00" className={INPUT} />
          </div>
        </div>
        <div>
          <label className={LABEL}>Prazo (opcional)</label>
          <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} className={INPUT} />
        </div>
        <button onClick={save} className="w-full rounded-2xl bg-emerald-400 py-3 text-sm font-semibold text-black transition active:scale-[0.99]">
          {goal ? 'Salvar meta' : 'Criar meta'}
        </button>
      </div>
    </Sheet>
  )
}

function CategoryModal({ cat, onClose }: { cat?: Category; onClose: () => void }) {
  const [name, setName] = useState(cat?.name ?? '')
  const [type, setType] = useState<TxType>(cat?.type ?? 'expense')
  const [icon, setIcon] = useState(cat?.icon ?? 'more')
  const [color, setColor] = useState(cat?.color ?? '#14b8a6')

  async function save() {
    if (!name.trim()) return
    const data: Omit<Category, 'id'> = { name: name.trim(), type, icon, color }
    if (cat?.id) await db.categories.update(cat.id, data)
    else await db.categories.add(data)
    onClose()
  }

  return (
    <Sheet title={cat ? 'Editar categoria' : 'Nova categoria'} onClose={onClose}>
      <div className="space-y-4">
        <div>
          <label className={LABEL}>Nome</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Assinaturas, Pets, Freelas…" className={INPUT} />
        </div>
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-white/[0.04] p-1">
          <button
            onClick={() => setType('expense')}
            className={`rounded-xl py-2 text-sm font-semibold transition ${
              type === 'expense' ? 'bg-zinc-900 text-rose-400 shadow' : 'text-zinc-500'
            }`}
          >
            Despesa
          </button>
          <button
            onClick={() => setType('income')}
            className={`rounded-xl py-2 text-sm font-semibold transition ${
              type === 'income' ? 'bg-zinc-900 text-emerald-400 shadow' : 'text-zinc-500'
            }`}
          >
            Receita
          </button>
        </div>
        <div>
          <label className={LABEL}>Ícone</label>
          <div className="flex flex-wrap gap-2">
            {ICON_OPTIONS.map((ic) => (
              <button
                key={ic}
                onClick={() => setIcon(ic)}
                className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${
                  icon === ic
                    ? 'border-emerald-400/60 bg-emerald-400/10 text-emerald-300'
                    : 'border-white/10 text-zinc-500'
                }`}
              >
                <Icon name={ic} size={16} />
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className={LABEL}>Cor</label>
          <div className="flex flex-wrap gap-2">
            {COLOR_OPTIONS.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                className={`h-8 w-8 rounded-full ${color === c ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-zinc-950' : ''}`}
                style={{ background: c }}
                aria-label={`Cor ${c}`}
              />
            ))}
          </div>
        </div>
        <button onClick={save} className="w-full rounded-2xl bg-emerald-400 py-3 text-sm font-semibold text-black transition active:scale-[0.99]">
          {cat ? 'Salvar categoria' : 'Criar categoria'}
        </button>
      </div>
    </Sheet>
  )
}

function RecurringModal({
  rec,
  categories,
  onClose,
}: {
  rec?: Recurring
  categories: Category[]
  onClose: () => void
}) {
  const [label, setLabel] = useState(rec?.label ?? '')
  const [type, setType] = useState<TxType>(rec?.type ?? 'expense')
  const [amount, setAmount] = useState(rec ? (rec.amount / 100).toFixed(2).replace('.', ',') : '')
  const [categoryId, setCategoryId] = useState<number>(rec?.categoryId ?? 0)
  const [nextDue, setNextDue] = useState(rec?.nextDue ?? todayISO())
  const [remaining, setRemaining] = useState(rec?.remaining != null ? String(rec.remaining) : '')

  const cats = categories.filter((c) => c.type === type)

  useEffect(() => {
    const list = categories.filter((c) => c.type === type)
    if (!list.some((c) => c.id === categoryId)) setCategoryId(list[0]?.id ?? 0)
  }, [type, categories, categoryId])

  async function save() {
    const cents = toCents(amount)
    if (!label.trim() || cents <= 0 || !categoryId) return
    const rem = remaining.trim() === '' ? null : Math.max(0, parseInt(remaining, 10) || 0)
    const data: Omit<Recurring, 'id'> = {
      type,
      amount: cents,
      categoryId,
      label: label.trim(),
      nextDue,
      total: rec?.total ?? null,
      nextNumber: rec?.nextNumber ?? null,
      remaining: rem,
      active: rec ? rec.active : true,
      createdAt: rec?.createdAt ?? Date.now(),
    }
    if (rec?.id) await db.recurring.update(rec.id, data)
    else await db.recurring.add(data)
    onClose()
  }

  return (
    <Sheet title={rec ? 'Editar recorrência' : 'Nova recorrência'} onClose={onClose}>
      <div className="space-y-4">
        <div>
          <label className={LABEL}>Descrição</label>
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex.: Crédito Pessoal 211" className={INPUT} />
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-white/[0.04] p-1">
          <button
            onClick={() => setType('expense')}
            className={`rounded-xl py-2 text-sm font-semibold transition ${
              type === 'expense' ? 'bg-zinc-900 text-rose-400 shadow' : 'text-zinc-500'
            }`}
          >
            Despesa
          </button>
          <button
            onClick={() => setType('income')}
            className={`rounded-xl py-2 text-sm font-semibold transition ${
              type === 'income' ? 'bg-zinc-900 text-emerald-400 shadow' : 'text-zinc-500'
            }`}
          >
            Receita
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL}>Valor (R$)</label>
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              placeholder="0,00"
              className={INPUT}
            />
          </div>
          <div>
            <label className={LABEL}>Próximo vencimento</label>
            <input type="date" value={nextDue} onChange={(e) => setNextDue(e.target.value)} className={INPUT} />
          </div>
        </div>

        <div>
          <label className={LABEL}>Categoria</label>
          <div className="grid grid-cols-3 gap-2">
            {cats.map((c) => {
              const active = c.id === categoryId
              return (
                <button
                  key={c.id}
                  onClick={() => setCategoryId(c.id!)}
                  className={`flex flex-col items-center gap-1 rounded-2xl border p-2 text-[11px] transition ${
                    active
                      ? 'border-emerald-400/60 bg-emerald-400/10 text-emerald-300'
                      : 'border-white/[0.08] bg-white/[0.02] text-zinc-400'
                  }`}
                >
                  <span
                    className="flex h-8 w-8 items-center justify-center rounded-full"
                    style={{ background: `${c.color}20`, color: c.color }}
                  >
                    <Icon name={c.icon} size={16} />
                  </span>
                  <span className="line-clamp-1">{c.name}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <label className={LABEL}>Parcelas restantes (deixe vazio = mensal fixo)</label>
          <input
            value={remaining}
            onChange={(e) => setRemaining(e.target.value)}
            inputMode="numeric"
            placeholder="Ex.: 8"
            className={INPUT}
          />
        </div>

        <button
          onClick={save}
          className="w-full rounded-2xl bg-emerald-400 py-3 text-sm font-semibold text-black transition active:scale-[0.99]"
        >
          {rec ? 'Salvar recorrência' : 'Criar recorrência'}
        </button>

        <p className="text-[11px] text-zinc-600">
          O Nexo lança automaticamente no vencimento — inclusive os meses em atraso.
        </p>
      </div>
    </Sheet>
  )
}

function CardModal({ card, onClose }: { card?: Card; onClose: () => void }) {
  const [name, setName] = useState(card?.name ?? '')
  const [balance, setBalance] = useState(card ? (card.balance / 100).toFixed(2).replace('.', ',') : '')

  async function save() {
    const cents = toCents(balance)
    if (!name.trim()) return
    const data = { name: name.trim(), balance: cents }
    if (card?.id) await db.cards.update(card.id, data)
    else await db.cards.add(data)
    onClose()
  }

  return (
    <Sheet title={card ? 'Editar cartão' : 'Novo cartão'} onClose={onClose}>
      <div className="space-y-4">
        <div>
          <label className={LABEL}>Nome do cartão</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Nubank, Santander…" className={INPUT} />
        </div>
        <div>
          <label className={LABEL}>Saldo devedor (R$)</label>
          <input
            value={balance}
            onChange={(e) => setBalance(e.target.value)}
            inputMode="decimal"
            placeholder="0,00"
            className={INPUT}
          />
        </div>
        <button
          onClick={save}
          className="w-full rounded-2xl bg-emerald-400 py-3 text-sm font-semibold text-black transition active:scale-[0.99]"
        >
          {card ? 'Salvar cartão' : 'Adicionar cartão'}
        </button>
      </div>
    </Sheet>
  )
}

function AccountModal({ account, onClose }: { account?: Account; onClose: () => void }) {
  const [name, setName] = useState(account?.name ?? '')
  const [type, setType] = useState<Account['type']>(account?.type ?? 'checking')
  const [initial, setInitial] = useState(account ? (account.initialBalance / 100).toFixed(2).replace('.', ',') : '')

  async function save() {
    if (!name.trim()) return
    const data: Omit<Account, 'id'> = { name: name.trim(), type, initialBalance: toCents(initial) }
    if (account?.id) await db.accounts.update(account.id, data)
    else await db.accounts.add(data)
    onClose()
  }

  return (
    <Sheet title={account ? 'Editar conta' : 'Nova conta'} onClose={onClose}>
      <div className="space-y-4">
        <div>
          <label className={LABEL}>Nome da conta</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Nubank, Caixa, Carteira…"
            className={INPUT}
          />
        </div>
        <div>
          <label className={LABEL}>Tipo</label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as Account['type'])}
            className={INPUT}
          >
            {ACCOUNT_TYPES.map((t) => (
              <option key={t.value} value={t.value} className="bg-zinc-900">
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={LABEL}>Saldo inicial (R$)</label>
          <input
            value={initial}
            onChange={(e) => setInitial(e.target.value)}
            inputMode="decimal"
            placeholder="0,00"
            className={INPUT}
          />
        </div>
        <button
          onClick={save}
          className="w-full rounded-2xl bg-emerald-400 py-3 text-sm font-semibold text-black transition active:scale-[0.99]"
        >
          {account ? 'Salvar conta' : 'Adicionar conta'}
        </button>
      </div>
    </Sheet>
  )
}

function TransferModal({
  accounts,
  cards,
  onClose,
}: {
  accounts: Account[]
  cards: Card[]
  onClose: () => void
}) {
  const options = [
    ...accounts.map((a) => ({ value: `a:${a.id}`, label: `${a.name} (conta)` })),
    ...cards.map((c) => ({ value: `c:${c.id}`, label: `${c.name} (cartão)` })),
  ]
  const [from, setFrom] = useState(options[0]?.value ?? '')
  const [to, setTo] = useState(options[1]?.value ?? options[0]?.value ?? '')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(todayISO())
  const [note, setNote] = useState('')

  async function save() {
    const cents = toCents(amount)
    if (!from || !to || from === to || cents <= 0) return
    const [fk, fid] = from.split(':')
    const [tk, tid] = to.split(':')
    const data: Omit<Transfer, 'id'> = {
      fromAccountId: fk === 'a' ? Number(fid) : undefined,
      fromCardId: fk === 'c' ? Number(fid) : undefined,
      toAccountId: tk === 'a' ? Number(tid) : undefined,
      toCardId: tk === 'c' ? Number(tid) : undefined,
      amount: cents,
      date,
      note: note.trim() || undefined,
      createdAt: Date.now(),
    }
    await db.transfers.add(data)
    onClose()
  }

  return (
    <Sheet title="Nova transferência" onClose={onClose}>
      <div className="space-y-4">
        <div>
          <label className={LABEL}>De</label>
          <select value={from} onChange={(e) => setFrom(e.target.value)} className={INPUT}>
            {options.map((o) => (
              <option key={o.value} value={o.value} className="bg-zinc-900">
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={LABEL}>Para</label>
          <select value={to} onChange={(e) => setTo(e.target.value)} className={INPUT}>
            {options.map((o) => (
              <option key={o.value} value={o.value} className="bg-zinc-900">
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL}>Valor (R$)</label>
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              placeholder="0,00"
              className={INPUT}
            />
          </div>
          <div>
            <label className={LABEL}>Data</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={INPUT} />
          </div>
        </div>
        <div>
          <label className={LABEL}>Nota (opcional)</label>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ex.: pagamento da fatura"
            className={INPUT}
          />
        </div>
        <button
          onClick={save}
          className="w-full rounded-2xl bg-emerald-400 py-3 text-sm font-semibold text-black transition active:scale-[0.99]"
        >
          Transferir
        </button>
        <p className="text-[11px] text-zinc-600">
          Transferir para um cartão reduz a dívida dele (sem virar despesa nova). De uma conta para outra, só move o dinheiro.
        </p>
      </div>
    </Sheet>
  )
}
