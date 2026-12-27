import { Link } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ArrowDownCircle,
  ArrowRight,
  Bookmark,
  Briefcase,
  Building2,
  Calculator,
  Landmark,
  Percent,
  PiggyBank,
  Receipt,
  Repeat,
  Scale,
  ShieldCheck,
  Target,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useSavedCalculations } from "@/hooks/use-saved-calculations";
import { SMALL_SAVINGS_RATES_Q3_FY2627, TAX_YEAR_LABEL } from "@shared/constants/taxRates";

const CALCULATOR_CARDS = [
  {
    title: "Goals & Net Worth",
    description: "Track life goals, readiness progress, liabilities, allocation pie chart, and saved scenarios.",
    href: "/goals",
    icon: Target,
    category: "Overview",
    badge: "Portfolio",
  },
  {
    title: "EMI Calculator",
    description: "Home, car & personal loan EMI with prepayment savings, effective APR, and full amortization schedule.",
    href: "/emi",
    icon: Calculator,
    category: "Loans",
    badge: "Prepayments",
  },
  {
    title: "Prepay vs. SIP",
    description: "Equal-cashflow comparison of home loan prepayment vs. equity SIP with Sec 24(b) & LTCG tax.",
    href: "/prepay-vs-sip",
    icon: Scale,
    category: "Loans",
    badge: "Comparison",
  },
  {
    title: "Rent vs. Buy",
    description: "Metro India home-buy decision model with stamp duty, maintenance, rent hike & break-even year.",
    href: "/rent-vs-buy",
    icon: Building2,
    category: "Loans",
    badge: "Break-Even",
  },
  {
    title: "SIP Calculator",
    description: "Project monthly wealth with Step-Up SIP, inflation-adjusted real value, LTCG tax, and Goal Seek.",
    href: "/sip",
    icon: TrendingUp,
    category: "Investments",
    badge: "Step-Up + Goal Seek",
  },
  {
    title: "Lumpsum Calculator",
    description: "One-time investment growth across compounding frequencies with equivalent SIP comparison.",
    href: "/lumpsum",
    icon: Wallet,
    category: "Investments",
    badge: "vs SIP",
  },
  {
    title: "SWP Calculator",
    description: "Systematic Withdrawal Plan with annual inflation step-up and exact corpus longevity alerts.",
    href: "/swp",
    icon: ArrowDownCircle,
    category: "Investments",
    badge: "Longevity",
  },
  {
    title: "CAGR & XIRR",
    description: "Measure smooth CAGR or exact annualized XIRR on irregular cashflows with CSV import.",
    href: "/cagr-xirr",
    icon: Percent,
    category: "Investments",
    badge: "CSV Import",
  },
  {
    title: "Fixed Deposit (FD)",
    description: "Cumulative & payout FDs with true APY yield, Senior Citizen bonus, and TDS threshold check.",
    href: "/fd",
    icon: Landmark,
    category: "Deposits",
    badge: "TDS + APY",
  },
  {
    title: "Recurring Deposit (RD)",
    description: "Bank-verified quarterly compounded RD returns with Senior Citizen rate & post-tax estimates.",
    href: "/rd",
    icon: Repeat,
    category: "Deposits",
    badge: "Verified Formula",
  },
  {
    title: "PPF & SSY",
    description: "EEE tax-free govt schemes seeded with Q3 FY 2026–27 rates (PPF 7.1%, SSY 8.2%).",
    href: "/ppf-ssy",
    icon: ShieldCheck,
    category: "Schemes",
    badge: "EEE Govt",
  },
  {
    title: "EPF Calculator",
    description: "EPFO monthly running-balance corpus projection with annual salary hike & 8.25% rate.",
    href: "/epf",
    icon: Briefcase,
    category: "Schemes",
    badge: "EPFO 8.25%",
  },
  {
    title: "Income Tax (FY 26-27)",
    description: "Old vs. New Regime comparator under Income Tax Act, 2025 with ₹12L rebate & marginal relief.",
    href: "/tax",
    icon: Receipt,
    category: "Tax",
    badge: "Marginal Relief",
  },
  {
    title: "Retirement Planner",
    description: "Inflation-adjusted annuity-due corpus planner with existing savings & full drawdown to life expectancy.",
    href: "/retirement",
    icon: PiggyBank,
    category: "Planning",
    badge: "Real Drawdown",
  },
];

const ROUTE_MAP: Record<string, string> = {
  emi: "/emi",
  "prepay-vs-sip": "/prepay-vs-sip",
  "rent-vs-buy": "/rent-vs-buy",
  sip: "/sip",
  lumpsum: "/lumpsum",
  swp: "/swp",
  cagr: "/cagr-xirr",
  xirr: "/cagr-xirr",
  fd: "/fd",
  rd: "/rd",
  ppf: "/ppf-ssy",
  ssy: "/ppf-ssy",
  epf: "/epf",
  tax: "/tax",
  retirement: "/retirement",
};

export default function Dashboard() {
  const { allItems, isCloud } = useSavedCalculations();

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <Badge variant="secondary" className="mb-2 gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
            {TAX_YEAR_LABEL} Rules • Zero Ads
          </Badge>
          <h1 className="text-3xl font-semibold tracking-tight">FinCalc Workbench</h1>
          <p className="text-muted-foreground mt-1 max-w-2xl">
            Accurate, unbiased Indian financial calculators with post-tax &amp; inflation insights, shareable links, CSV export, and scenario comparison.
          </p>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {CALCULATOR_CARDS.map((card) => (
          <Link key={card.href} href={card.href} className="group block focus:outline-none">
            <Card className="h-full transition-all hover:border-primary/50 hover:shadow-md group-focus-visible:ring-2 group-focus-visible:ring-ring">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                    <card.icon className="h-5 w-5" />
                  </div>
                  <Badge variant="outline" className="text-[11px] font-medium">
                    {card.badge}
                  </Badge>
                </div>
                <CardTitle className="text-lg mt-3 flex items-center justify-between">
                  {card.title}
                  <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
                </CardTitle>
                <CardDescription className="text-xs leading-relaxed">
                  {card.description}
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <Bookmark className="h-4 w-4 text-primary" />
                Recent Saved Scenarios
              </CardTitle>
              <CardDescription className="text-xs">
                {isCloud ? "Synced with your FinCalc account" : "Saved locally in this browser"}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {allItems.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                No saved scenarios yet. Open any calculator, tune your numbers, and click <strong>Save</strong> to compare options later.
              </div>
            ) : (
              <div className="space-y-2.5">
                {allItems.slice(0, 5).map((item) => {
                  const params = new URLSearchParams();
                  Object.entries(item.inputs).forEach(([k, v]) => {
                    if (v !== undefined && v !== null) params.set(k, String(v));
                  });
                  const href = `${ROUTE_MAP[item.type] ?? "/"}?${params.toString()}`;
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border p-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm truncate">{item.name}</span>
                          <Badge variant="secondary" className="text-[10px] uppercase">
                            {item.type}
                          </Badge>
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
                          {Object.entries(item.summary)
                            .slice(0, 2)
                            .map(([k, v]) => (
                              <span key={k}>
                                {k}: <strong className="text-foreground tabular-nums">{v}</strong>
                              </span>
                            ))}
                        </div>
                      </div>
                      <Button asChild size="sm" variant="outline" className="shrink-0">
                        <Link href={href}>Open</Link>
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">India Reference Rates</CardTitle>
            <CardDescription className="text-xs">
              {SMALL_SAVINGS_RATES_Q3_FY2627.quarter}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            {[
              ["EPF (Latest Approved)", `${SMALL_SAVINGS_RATES_Q3_FY2627.epf}% p.a.`],
              ["PPF (EEE)", `${SMALL_SAVINGS_RATES_Q3_FY2627.ppf}% p.a.`],
              ["Sukanya Samriddhi (SSY)", `${SMALL_SAVINGS_RATES_Q3_FY2627.ssy}% p.a.`],
              ["Senior Citizen (SCSS)", `${SMALL_SAVINGS_RATES_Q3_FY2627.scss}% p.a.`],
              ["NSC (5-Year)", `${SMALL_SAVINGS_RATES_Q3_FY2627.nsc}% p.a.`],
              ["Equity LTCG (>12 mo)", "12.5% above ₹1.25L"],
              ["FD TDS Limit (Gen / Sr)", "₹50K / ₹1L p.a."],
            ].map(([label, rate]) => (
              <div key={label} className="flex items-center justify-between border-b last:border-b-0 pb-2 last:pb-0">
                <span className="text-muted-foreground text-xs">{label}</span>
                <span className="font-semibold text-xs tabular-nums">{rate}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
