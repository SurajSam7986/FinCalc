import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Calendar, IndianRupee, Percent, ShieldCheck } from "lucide-react";
import {
  calculatePPF,
  calculateSSY,
  formatINR,
  formatINRCompact,
  formatPercent,
  PPF_DEFAULTS,
  SSY_DEFAULTS,
} from "@shared/finance";
import { SMALL_SAVINGS_RATES_Q3_FY2627 } from "@shared/constants/taxRates";
import { SliderNumberInput } from "@/components/calculator/SliderNumberInput";
import { MetricCard } from "@/components/calculator/MetricCard";
import { CalculatorToolbar } from "@/components/calculator/CalculatorToolbar";
import { FormulaAccordion } from "@/components/calculator/FormulaAccordion";
import {
  CHART_TOOLTIP_ITEM_STYLE,
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
} from "@/components/calculator/ChartTooltip";
import { useSavedCalculations } from "@/hooks/use-saved-calculations";
import { downloadCsv } from "@/lib/export-csv";

export default function PpfSsyCalculator() {
  const [scheme, setScheme] = useState<"ppf" | "ssy">("ppf");
  const [ppf, setPpf] = useState(PPF_DEFAULTS);
  const [ssy, setSsy] = useState(SSY_DEFAULTS);

  const { saveScenario: savePpf, isCloud } = useSavedCalculations("ppf");
  const { saveScenario: saveSsy } = useSavedCalculations("ssy");

  const ppfResult = useMemo(() => calculatePPF(ppf), [ppf]);
  const ssyResult = useMemo(() => calculateSSY(ssy), [ssy]);

  const activeResult = scheme === "ppf" ? ppfResult : ssyResult;
  const chartData = activeResult.yearlySchedule.map((r) => ({
    year: r.year,
    invested: r.cumulativeInvested,
    interest: Math.max(0, r.closingBalance - r.cumulativeInvested),
  }));

  const handleExportCsv = () => {
    downloadCsv(
      `fincalc-${scheme}-schedule.csv`,
      ["Year", "Contribution", "Interest Earned", "Cumulative Invested", "Closing Balance"],
      activeResult.yearlySchedule.map((r) => [
        r.year,
        r.contribution,
        r.interestEarned,
        r.cumulativeInvested,
        r.closingBalance,
      ]),
    );
  };

  const handleSave = async (name: string) => {
    if (scheme === "ppf") {
      await savePpf({
        type: "ppf",
        name,
        inputs: { ...ppf },
        summary: {
          "Annual Deposit": formatINR(ppf.annualInvestment),
          "Maturity": formatINRCompact(ppfResult.maturityValue),
          "Total Interest": formatINRCompact(ppfResult.totalInterest),
          "Tenure": `${ppf.tenureYears} yrs`,
        },
      });
    } else {
      await saveSsy({
        type: "ssy",
        name,
        inputs: { ...ssy },
        summary: {
          "Annual Deposit": formatINR(ssy.annualInvestment),
          "Maturity": formatINRCompact(ssyResult.maturityValue),
          "Maturity Age": `${ssyResult.maturityAge} yrs`,
          "Total Interest": formatINRCompact(ssyResult.totalInterest),
        },
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="secondary" className="gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              EEE Tax-Free • {SMALL_SAVINGS_RATES_Q3_FY2627.quarter}
            </Badge>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">PPF &amp; SSY Calculator</h1>
          <p className="text-muted-foreground mt-1">
            Government-backed small savings schemes with official Q3 FY 2026–27 interest rates
          </p>
        </div>
        <CalculatorToolbar
          calculatorLabel={scheme.toUpperCase()}
          onReset={() => (scheme === "ppf" ? setPpf(PPF_DEFAULTS) : setSsy(SSY_DEFAULTS))}
          onSave={handleSave}
          onExportCsv={handleExportCsv}
          isCloud={isCloud}
        />
      </div>

      <Tabs value={scheme} onValueChange={(v) => setScheme(v as "ppf" | "ssy")}>
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="ppf">PPF ({SMALL_SAVINGS_RATES_Q3_FY2627.ppf}%)</TabsTrigger>
          <TabsTrigger value="ssy">Sukanya Samriddhi ({SMALL_SAVINGS_RATES_Q3_FY2627.ssy}%)</TabsTrigger>
        </TabsList>

        <TabsContent value="ppf" className="mt-6 space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>PPF Parameters</CardTitle>
                <CardDescription>Annual cap ₹1,50,000 • 15-year lock-in + 5-year blocks</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <SliderNumberInput
                  id="ppf-amount"
                  label="Annual Investment"
                  value={ppf.annualInvestment}
                  onChange={(v) => setPpf((p) => ({ ...p, annualInvestment: v }))}
                  min={500}
                  max={150_000}
                  step={500}
                  prefix={<IndianRupee className="h-4 w-4" />}
                  minLabel="₹500"
                  maxLabel="₹1.5L (statutory max)"
                />
                <SliderNumberInput
                  id="ppf-tenure"
                  label="Tenure (Years)"
                  tooltip="Minimum 15 years; extendable in 5-year blocks up to 50 years."
                  value={ppf.tenureYears}
                  onChange={(v) => setPpf((p) => ({ ...p, tenureYears: v }))}
                  min={15}
                  max={50}
                  sliderMax={35}
                  step={5}
                  integer
                  prefix={<Calendar className="h-4 w-4" />}
                  minLabel="15 yrs"
                  maxLabel="35 yrs"
                />
                <SliderNumberInput
                  id="ppf-rate"
                  label="Interest Rate (% p.a.)"
                  value={ppf.interestRate}
                  onChange={(v) => setPpf((p) => ({ ...p, interestRate: v }))}
                  min={4}
                  max={12}
                  step={0.1}
                  prefix={<Percent className="h-4 w-4" />}
                  minLabel="4%"
                  maxLabel="12%"
                />
                <div className="space-y-2">
                  <Label htmlFor="ppf-freq">Deposit Timing</Label>
                  <Select
                    value={ppf.depositFrequency}
                    onValueChange={(v) =>
                      setPpf((p) => ({ ...p, depositFrequency: v as "yearly" | "monthly" }))
                    }
                  >
                    <SelectTrigger id="ppf-freq">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="yearly">Yearly Lumpsum (before 5th April — max interest)</SelectItem>
                      <SelectItem value="monthly">Monthly Installment (before 5th of each month)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            <Card aria-live="polite">
              <CardHeader className="pb-3">
                <CardTitle>Tax-Free PPF Maturity</CardTitle>
                <CardDescription>100% exempt interest and maturity under EEE status</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="text-4xl font-semibold tabular-nums tracking-tight">
                  {formatINR(ppfResult.maturityValue)}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <MetricCard label="Total Invested" value={formatINR(ppfResult.totalInvested)} />
                  <MetricCard
                    label="Tax-Free Interest"
                    value={formatINR(ppfResult.totalInterest)}
                    accent="success"
                  />
                  <MetricCard
                    label="Rate (Q3 FY 26-27)"
                    value={formatPercent(ppf.interestRate)}
                    accent="primary"
                  />
                  <MetricCard
                    label="Tenure"
                    value={`${ppf.tenureYears} yrs`}
                    sublabel={ppf.tenureYears > 15 ? `Extended ${ppf.tenureYears - 15} yrs` : "Base maturity"}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="ssy" className="mt-6 space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Sukanya Samriddhi Parameters</CardTitle>
                <CardDescription>Deposits for 15 yrs • Matures 21 yrs from account opening</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <SliderNumberInput
                  id="ssy-amount"
                  label="Annual Investment"
                  value={ssy.annualInvestment}
                  onChange={(v) => setSsy((p) => ({ ...p, annualInvestment: v }))}
                  min={250}
                  max={150_000}
                  step={500}
                  prefix={<IndianRupee className="h-4 w-4" />}
                  minLabel="₹250"
                  maxLabel="₹1.5L (statutory max)"
                />
                <SliderNumberInput
                  id="ssy-age"
                  label="Girl Child's Current Age (Years)"
                  tooltip="Account can be opened up to age 10."
                  value={ssy.girlAge}
                  onChange={(v) => setSsy((p) => ({ ...p, girlAge: v }))}
                  min={0}
                  max={10}
                  step={1}
                  integer
                  prefix={<Calendar className="h-4 w-4" />}
                  minLabel="0 yrs"
                  maxLabel="10 yrs"
                />
                <SliderNumberInput
                  id="ssy-rate"
                  label="Interest Rate (% p.a.)"
                  value={ssy.interestRate}
                  onChange={(v) => setSsy((p) => ({ ...p, interestRate: v }))}
                  min={4}
                  max={12}
                  step={0.1}
                  prefix={<Percent className="h-4 w-4" />}
                  minLabel="4%"
                  maxLabel="12%"
                />
              </CardContent>
            </Card>

            <Card aria-live="polite">
              <CardHeader className="pb-3">
                <CardTitle>Tax-Free SSY Maturity</CardTitle>
                <CardDescription>Matures when girl child turns {ssyResult.maturityAge} years old</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="text-4xl font-semibold tabular-nums tracking-tight">
                  {formatINR(ssyResult.maturityValue)}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <MetricCard label="Total Invested (15 yrs)" value={formatINR(ssyResult.totalInvested)} />
                  <MetricCard
                    label="Tax-Free Interest"
                    value={formatINR(ssyResult.totalInterest)}
                    accent="success"
                  />
                  <MetricCard
                    label="Balance at Age 18"
                    value={formatINRCompact(ssyResult.balanceAtAge18)}
                    sublabel="Up to 50% allowed for education"
                    accent="primary"
                  />
                  <MetricCard
                    label="Maturity Age"
                    value={`${ssyResult.maturityAge} yrs`}
                    sublabel="21 yrs from opening"
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <Card>
        <CardHeader>
          <CardTitle>{scheme.toUpperCase()} Growth Breakdown</CardTitle>
          <CardDescription>Cumulative deposits vs. tax-free compound interest</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="year" stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => `Yr ${v}`} />
              <YAxis stroke="hsl(var(--muted-foreground))" tickFormatter={formatINRCompact} width={74} />
              <Tooltip
                contentStyle={CHART_TOOLTIP_STYLE}
                itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                labelFormatter={(v) => `Year ${v}`}
                formatter={(value: number) => formatINR(value)}
              />
              <Legend />
              <Bar dataKey="invested" stackId="s" fill="hsl(var(--chart-1))" name="Cumulative Deposits" />
              <Bar dataKey="interest" stackId="s" fill="hsl(var(--chart-2))" name="Tax-Free Interest" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <FormulaAccordion
        description="Official Ministry of Finance annual compounding rules for PPF and SSY, pre-seeded with Q3 FY 2026–27 notified rates."
        formula="Balance(y) = (Balance(y−1) + Deposit(y)) × (1 + r)"
        assumptions={[
          "Interest rates are reviewed quarterly by the Ministry of Finance.",
          "Both PPF and SSY carry Exempt-Exempt-Exempt (EEE) status on interest and maturity (Old Regime deduction up to ₹1.5L u/s 80C).",
          "SSY requires deposits for 15 years only; years 16–21 continue compounding with zero new deposits.",
        ]}
      />
    </div>
  );
}
