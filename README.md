<div align="center">

<a href="https://fincalc-weld.vercel.app">
  <img src="docs/hero-banner.jpg" alt="FinCalc — India's Modern Financial Workbench" width="100%" />
</a>

<br />

# FinCalc

**Accurate, ad-free, open-formula personal finance & scenario-planning workbench built for India (FY 2026–27).**

<p>
  <a href="https://fincalc-weld.vercel.app"><img src="https://img.shields.io/badge/Live_Demo-fincalc--weld.vercel.app-2563eb?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Demo" /></a>
  <a href="https://github.com/SurajSam7986/FinCalc/tree/main/shared/finance/__tests__"><img src="https://img.shields.io/badge/Tests-47%2F47_Passing-10b981?style=for-the-badge&logo=vitest&logoColor=white" alt="Tests Passing" /></a>
  <img src="https://img.shields.io/badge/India_Tax-FY_2026--27-f59e0b?style=for-the-badge" alt="FY 2026-27" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-3178c6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/React-18-61dafb?style=for-the-badge&logo=react&logoColor=111827" alt="React 18" />
  <img src="https://img.shields.io/badge/License-MIT-64748b?style=for-the-badge" alt="MIT License" />
</p>

<p>
  <a href="https://fincalc-weld.vercel.app"><strong>Launch Live App »</strong></a>
  ·
  <a href="#-screenshots">Screenshots</a>
  ·
  <a href="#-complete-calculator-suite">Calculators</a>
  ·
  <a href="#-architecture">Architecture</a>
  ·
  <a href="#-rest-api">API</a>
  ·
  <a href="#-quick-start">Quick Start</a>
</p>

</div>

---

## ✨ Why FinCalc?

Most online Indian financial calculators are buried inside brokerages or loan marketplaces—full of lead-capture popups, hidden post-tax/inflation drag, zero persistence, and occasionally **wrong formulas**.

**FinCalc** is built to be different:

| Capability | Typical Bank / Broker Tools | **FinCalc** |
| :--- | :---: | :---: |
| Ads, loan spam & demat funnels | Heavy | **Zero** |
| Post-tax (FY 2026–27) & inflation-adjusted real returns | Rare | **Built-in toggles** |
| Bank-verified formulas with automated unit tests | Unverified | **47/47 Vitest tests** |
| Save, rename & compare scenarios side-by-side | No | **Guest `localStorage` + Cloud Sync** |
| Shareable parameter URLs & CSV / Print PDF export | Rarely | **Every calculator** |
| Transparent *"How this is calculated"* formula drawer | Missing | **Every calculator** |
| Dark & Light mode with accessible Indian `₹` formatting | Inconsistent | **Native (`₹12.5L`, `₹1.25Cr`)** |

---

## 📸 Screenshots

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Income Tax Comparator (FY 2026–27) — Dark Mode</strong><br />
      <sub>Sec 157/87A rebate, marginal relief &amp; full slab breakdown</sub>
    </td>
    <td width="50%" align="center">
      <strong>CAGR &amp; XIRR Calculator — Light Mode</strong><br />
      <sub>Newton-Raphson + bisection solver with CSV cashflow import</sub>
    </td>
  </tr>
  <tr>
    <td><img src="docs/income-tax-dark.png" alt="FinCalc Income Tax Comparator in Dark Mode" /></td>
    <td><img src="docs/xirr-light.png" alt="FinCalc CAGR and XIRR Calculator in Light Mode" /></td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <strong>Recurring Deposit (RD) Calculator — Dark Mode</strong><br />
      <sub>Bank-verified Indian quarterly compounding (₹5,000/mo @ 7% for 12m = ₹62,311 exact)</sub>
      <br /><br />
      <img src="docs/rd-dark.png" alt="FinCalc Recurring Deposit Calculator in Dark Mode" width="72%" />
    </td>
  </tr>
</table>

---

## 🧮 Complete Calculator Suite

**14 modules / 15 verified calculation engines** sharing one pure TypeScript domain layer (`shared/finance/`):

### 📊 Overview & Planning
| Tool | Route | Key Capabilities |
| :--- | :--- | :--- |
| **Overview Dashboard** | `/` | Quick-launch grid, recent saved scenarios & Q3 FY 2026–27 reference rates |
| **Goals & Net Worth** | `/goals` | Custom financial goals, readiness progress bars, liabilities, allocation donut chart |
| **Retirement Planner** | `/retirement` | Growing annuity-due PV formula, existing corpus, separate pre-/post-retirement returns, exact depletion to `₹0` at life expectancy |

### 🏠 Loans & Home Decisions
| Tool | Route | Key Capabilities |
| :--- | :--- | :--- |
| **EMI Calculator** | `/emi` | Years/Months toggle, `0%` rate guard, one-time & recurring prepayments, IRR effective APR, full year/month amortization & CSV |
| **Prepay vs. SIP** | `/prepay-vs-sip` | Equal-cashflow comparison (redirects freed EMI after payoff), optional Old Regime **Sec 24(b)** & **LTCG** tax |
| **Rent vs. Buy** | `/rent-vs-buy` | Metro India model with down payment, stamp duty, maintenance, rent escalation, appreciation, break-even year & LTCG |

### 📈 Investments & Returns
| Tool | Route | Key Capabilities |
| :--- | :--- | :--- |
| **SIP Calculator** | `/sip` | Fixed & **Step-Up SIP**, inflation-adjusted real corpus, FY 2026–27 **LTCG** estimate & **Goal Seek** reverse solver |
| **Lumpsum Calculator** | `/lumpsum` | Annual / half-yearly / quarterly / monthly compounding, stacked Principal vs. Returns bar chart & equivalent SIP comparison |
| **SWP Calculator** | `/swp` | Monthly withdrawal with annual inflation step-up & exact corpus depletion month alert |
| **CAGR & XIRR** | `/cagr-xirr` | Smooth CAGR growth curve + irregular dated cashflows XIRR solver with **CSV upload/export** |

### 🏦 Deposits, Govt Schemes & Tax
| Tool | Route | Key Capabilities |
| :--- | :--- | :--- |
| **Fixed Deposit (FD)** | `/fd` | Cumulative & non-cumulative payouts, true **Effective Annual Yield (APY)**, Senior Citizen `+0.50%`, **Sec 393 TDS** & **Form 121** alert |
| **Recurring Deposit (RD)** | `/rd` | Exact Indian bank quarterly-compounded formula on monthly deposits, Senior Citizen bonus & post-tax yield |
| **PPF & SSY** | `/ppf-ssy` | Official Q3 FY 2026–27 rates (**PPF 7.1%**, **SSY 8.2%**), EEE badges, deposit timing & age-18 education balance |
| **EPF Calculator** | `/epf` | EPFO monthly running-balance interest (`8.25%` latest approved FY 2025–26), employer 3.67% share & annual salary hike |
| **Income Tax (FY 26–27)** | `/tax` | **Income Tax Act, 2025** Old vs. New Regime comparator, `₹75K` std deduction, `₹12L` rebate, **marginal relief**, surcharge relief & slab tables |

---

## 🎯 FY 2026–27 Regulatory Baseline

All tax slabs, thresholds, and government rates live in a **single centralized file** — [`shared/constants/taxRates.ts`](shared/constants/taxRates.ts) — so annual Union Budget or quarterly Ministry of Finance updates take one edit:

- **Income Tax Act, 2025 (w.e.f. Apr 1, 2026):** Default New Regime (`₹0–4L` Nil → `>₹24L` 30%), `₹75,000` standard deduction, `₹60,000` rebate → **₹0 tax up to ₹12.75L gross salary** (with marginal relief just above ₹12L taxable income).
- **Equity Mutual Funds:** STCG (`≤12 mo`) **20%** • LTCG (`>12 mo`) **12.5%** above **₹1.25L/yr** exemption.
- **Bank FD / RD TDS (Sec 393):** `10%` above **₹50,000/yr** (general) or **₹1,00,000/yr** (senior citizens 60+); **Form 121** replaces Forms 15G/15H.
- **Small Savings (Q3 FY 2026–27, Oct–Dec 2026):** PPF `7.1%` • SSY `8.2%` • SCSS `8.2%` • NSC `7.7%` • EPF `8.25%` *(latest officially declared FY 2025–26; FY 2026–27 pending)*.

---

## 🏗️ Architecture

```mermaid
flowchart LR
  subgraph Client["React 18 + Vite + shadcn/ui"]
    Pages["15 Views (Dashboard, Goals, 13 Calculators)"]
    Kit["Reusable Kit (SliderNumberInput, Toolbar, Drawer)"]
    Local["localStorage + URL Query State"]
  end

  subgraph Shared["Shared Domain Layer (shared/)"]
    Engine["shared/finance/ (15 Pure Tested Engines)"]
    Rates["shared/constants/taxRates.ts (FY 2026-27)"]
    Schema["shared/schema.ts (Drizzle + Zod)"]
  end

  subgraph Server["Express API / Vercel Serverless (api/index.js)"]
    MW["helmet + rateLimit + Safe Logger"]
    API["/api/health, /rates, /calculate/*, /auth/*, /calculations/*"]
    Store["PgStorage (Neon Postgres) | MemStorage Fallback"]
  end

  Pages --> Kit
  Pages --> Engine
  Pages --> Local
  Local -.-> API
  MW --> API
  API --> Schema
  API --> Engine
  API --> Rates
  API --> Store
```

---

## 🔌 REST API

All calculation endpoints are powered by the exact same Zod-validated `shared/finance/` engine used on the client:

| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/health` | Public | Liveness, active storage mode & tax year |
| `GET` | `/api/rates` | Public | Centralized FY 2026–27 tax slabs, TDS & small savings rates |
| `POST` | `/api/calculate/:type` | Public | Run any of the 15 engines (`emi`, `sip`, `lumpsum`, `fd`, `rd`, `retirement`, `swp`, `prepay-vs-sip`, `ppf`, `ssy`, `epf`, `tax`, `cagr`, `xirr`, `rent-vs-buy`) |
| `POST` | `/api/auth/register` | Public | Create account (`scrypt` salted hash + HttpOnly session) |
| `POST` | `/api/auth/login` | Public | Sign in with timing-safe verification |
| `POST` | `/api/auth/logout` | Session | Destroy session & clear cookie |
| `GET` | `/api/auth/me` | Public | Retrieve current authenticated user (safe projection) |
| `GET/POST` | `/api/calculations` | Required | List / save user-scoped calculator scenarios |
| `GET/PATCH/DELETE` | `/api/calculations/:id` | Required | Read, rename, or delete a saved scenario |
| `POST` | `/api/calculations/bulk-import` | Required | Sync guest `localStorage` scenarios to PostgreSQL |

---

## 🚀 Quick Start

### Prerequisites
- **Node.js 20+** (tested on Node 22)
- *(Optional)* PostgreSQL / [Neon](https://neon.tech) URL for cross-device cloud account sync (guest `localStorage` + shareable URLs work permanently without a database)

### Local Development
```bash
git clone https://github.com/SurajSam7986/FinCalc.git
cd FinCalc
npm install
cp .env.example .env   # Optional: add DATABASE_URL and SESSION_SECRET
npm run dev
```

### Verification & Build
```bash
npm run check          # Strict TypeScript across client, shared, server
npm test               # Vitest unit + Supertest API integration suites (47 tests)
npm run build          # Builds client (dist/public), server (dist/index.js), & Vercel handler (api/index.js)
npm start              # Run production server locally
```

### Deploy Free on Vercel
FinCalc includes a zero-config [`vercel.json`](vercel.json) and pre-bundled serverless handler (`api/index.js`) with zero Vite runtime dependencies:

1. Push to GitHub and import into [Vercel](https://vercel.com) (Hobby free plan).
2. *(Optional)* Add `DATABASE_URL` and `SESSION_SECRET` environment variables and run `npm run db:push`.
3. Every route works out of the box—SPA deep links rewrite to `dist/public/index.html` and `/api/*` executes on Vercel Functions.

---

## 🛡️ Security & Privacy

- **Password Security:** Node `crypto.scrypt` with random 16-byte salt and `crypto.timingSafeEqual` verification.
- **Session Hardening:** `HttpOnly`, `SameSite=Lax`, `Secure` (production) cookies; session regeneration on auth.
- **API Defenses:** `helmet` CSP headers, `express-rate-limit` (global + stricter auth limiter), `100kb` JSON body limits, strict Zod input validation, and ownership isolation on every calculation CRUD route.
- **Safe Observability:** Metadata-only API logging (never logs passwords, tokens, or financial payloads); global error handler never crashes the Node process.
- **Safe Exports:** CSV exporter escapes formula-injection prefixes (`=`, `+`, `-`, `@`).

---

## 📁 Project Structure

```text
FinCalc/
├── api/index.js               # Pre-bundled Vercel Serverless Express handler (0 Vite deps)
├── docs/                      # README hero banner & verified screenshots
├── shared/
│   ├── constants/taxRates.ts  # Centralized India FY 2026-27 rules & govt rates
│   ├── finance/               # 15 pure, deterministic calculation engines + unit tests
│   └── schema.ts              # Drizzle ORM tables & strict Zod schemas
├── server/
│   ├── app.ts                 # Hardened Express app factory
│   ├── auth.ts                # scrypt password hashing & session setup
│   ├── db.ts                  # Conditional Neon/PostgreSQL pool
│   ├── logger.ts              # Zero-dependency logger
│   ├── routes.ts              # Complete REST API
│   ├── storage.ts             # PgStorage + MemStorage fallback
│   ├── vercel.ts              # Serverless entrypoint
│   └── __tests__/api.test.ts  # Supertest API integration tests
├── client/
│   └── src/
│       ├── components/calculator/  # Reusable SliderNumberInput, Toolbar, Drawer, FormulaAccordion
│       ├── hooks/                  # useUrlState, useAuth, useSavedCalculations
│       ├── lib/                    # export-csv (formula-safe), queryClient, utils
│       └── pages/                  # Dashboard, Goals & all calculator views
├── vercel.json                # SPA + /api/* serverless routing config
└── vitest.config.ts           # Test runner configuration
```

---

## 📄 License & Disclaimer

Distributed under the **MIT License**.

> **Disclaimer:** FinCalc provides mathematical projections and FY 2026–27 tax estimates strictly for educational and informational purposes. It does not constitute SEBI-registered investment, financial, legal, or tax advice.

---

<div align="center">

**Built with precision for Indian savers, investors, and homebuyers.**

If you find FinCalc useful, consider giving it a ⭐ on GitHub!

[🌐 **Open FinCalc**](https://fincalc-weld.vercel.app) · [🐛 **Report an Issue**](https://github.com/SurajSam7986/FinCalc/issues)

</div>
