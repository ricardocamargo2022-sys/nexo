# Nexo — Finanças pessoais (PWA)

App de controle financeiro **offline e privado**: tudo fica no seu aparelho (IndexedDB), sem cadastro e sem banco de dados na nuvem.

## ✨ Funcionalidades (v1)

- **Início:** saldo total, receitas/despesas do mês, gráfico de gastos por categoria, últimos lançamentos e navegação por mês.
- **Lançamentos:** adicionar, editar, excluir, buscar e filtrar (todos / despesas / receitas).
- **Orçamento:** limite mensal por categoria com barra de progresso (alerta ao passar de 80% e 100%).
- **Metas:** objetivo, valor guardado, prazo e barra de progresso.
- **Categorias:** criar/editar/excluir, com ícone e cor.
- **Backup:** exportar/importar JSON (todos os dados).
- **PWA:** instalável (Android/iOS), funciona offline, atualização automática.

## 🧱 Stack

- React 19 + TypeScript + Vite
- Tailwind CSS v4
- Dexie (IndexedDB) + dexie-react-hooks
- Recharts (gráficos)
- lucide-react (ícones)
- vite-plugin-pwa (manifest + service worker)

## 🚀 Rodar

```bash
npm install
npm run dev
```

Abre em `http://localhost:5173`.

## 📦 Build de produção

```bash
npm run build
npm run preview
```

Gera em `dist/`. O PWA é gerado automaticamente (`sw.js` + `manifest.webmanifest`).

## ☁️ Deploy (Vercel)

1. Crie um repositório no GitHub e envie o projeto.
2. Na Vercel, importe o repositório.
3. Framework: **Vite** · Build: `npm run build` · Output: `dist`.
4. Pronto — o app fica instalável no celular.

## 🗂️ Estrutura

```
src/
  App.tsx   # telas: Início, Lançamentos, Orçamento, Mais + modais
  db.ts     # Dexie: categories, transactions, budgets, goals (seed)
  lib.ts    # formatação BRL, datas, centavos
  index.css # Tailwind
public/
  favicon.svg, pwa-192.png, pwa-512.png
```

## 💡 Roadmap (próximas versões)

- [ ] Contas/carteiras (ex.: dinheiro, débito, crédito) e saldo por conta
- [ ] Lançamentos recorrentes (aluguel, salário, assinaturas)
- [ ] Importar extrato CSV/OFX do banco
- [ ] Parcelamento e cartão de crédito
- [ ] Tema escuro
- [ ] Backup automático (Google Drive / Supabase)
- [ ] Biometria (WebAuthn) para abrir o app
- [ ] Multimoedas e tags
- [ ] Relatórios por período e comparativo entre meses
- [ ] IA para categorizar automaticamente
