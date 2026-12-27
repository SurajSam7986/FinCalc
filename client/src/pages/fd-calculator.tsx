import { useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, Calendar, IndianRupee, Percent } from "lucide-react";
import {
  calculateFD,
  FD_DEFAULTS,
  formatINR,
  formatINRCompact,
  formatPercent,
} from "@shared/finance";
import { DEPOSIT_TDS, TAX_SLAB_OPTIONS, TAX_YEAR_LABEL } from "@shared/constants/taxRates";
import { SliderNumberInput } from "@/components/calculator/SliderNumberInput";
import { MetricCard } from "@/components/calculator/MetricCard";
import { CalculatorToolbar } from "@/components/calculator/CalculatorToolbar";
import { FormulaAccordion } from "@/components/calculator/FormulaAccordion";
import {
  CHART_TOOLTIP_ITEM_STYLE,
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
} from "@/components/calculator/ChartTooltip";
import { useUrlState } from "@/hooks/use-url-state";
import { useSavedCalculations } from "@/hooks/use-saved-calculations";
import { downloadCsv } from "@/lib/export-csv";

export default function FDCalculator() {
  const { values, updateField, reset } = useUrlState(FD_DEFAULTS, {
    compoundingFrequency: ["monthly", "quarterly", "half-yearly", "yearly"] as const,
    payoutMode: ["cumulative", "monthly", "quarterly"] as const,
  });
  const { saveScenario, isCloud } = useSavedCalculations("fd");

  const result = useMemo(() => calculateFD(values), [values]);

  const handleExportCsv = () => {
    downloadCsv(
      "fincalc-fd-schedule.csv",
      ["Year", "Opening Balance", "Interest Earned", "Estimated Tax", "Closing Balance"],
      result.yearlySchedule.map((r) => [
        r.year,
        r.openingBalance,
        r.interestEarned,
        r.estimatedTax,
        r.closingBalance,
      ]),
    );
  };

  const handleSave = async (name: string) => {
    await saveScenario({
      type: "fd",
      name,
      inputs: { ...values },
      summary: {
        "Principal": formatINR(result.principal),
        "Maturity": formatINR(result.maturityAmount),
        "Effective Yield": formatPercent(result.effectiveAnnualYield),
        "Post-Tax Yield": formatPercent(result.postTaxYieldPercent),
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Fixed Deposit Calculator</h1>
          <p className="text-muted-foreground mt-1">
            Cumulative &amp; payout FDs with true Effective Annual Yield (APY), Senior Citizen bonus, and {TAX_YEAR_LABEL} TDS check
          </p>
        </div>
        <CalculatorToolbar
          calculatorLabel="FD"
          onReset={reset}
          onSave={handleSave}
          onExportCsv={handleExportCsv}
          isCloud={isCloud}
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Deposit Details</CardTitle>
            <CardDescription>Enter your bank or post office FD parameters</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <SliderNumberInput
              id="deposit-amount"
              label="Deposit Amount"
              value={values.depositAmount}
              onChange={(v) => updateField("depositAmount", v)}
              min={0}
              max={100_000_000}
              sliderMin={10_000}
              sliderMax={10_000_000}
              step={10_000}
              prefix={<IndianRupee className="h-4 w-4" />}
              minLabel="₹10K"
              maxLabel="₹1Cr"
              testId="deposit-amount"
            />

            <SliderNumberInput
              id="interest-rate"
              label="Base Interest Rate (% p.a.)"
              value={values.interestRate}
              onChange={(v) => updateField("interestRate", v)}
              min={0}
              max={20}
              sliderMin={3}
              sliderMax={12}
              step={0.05}
              sliderStep={0.1}
              prefix={<Percent className="h-4 w-4" />}
              minLabel="3%"
              maxLabel="12%"
              testId="interest-rate"
            />

            <SliderNumberInput
              id="tenure"
              label="Tenure (Months)"
              value={values.tenureMonths}
              onChange={(v) => updateField("tenureMonths", v)}
              min={1}
              max={240}
              sliderMin={3}
              sliderMax={120}
              step={1}
              integer
              prefix={<Calendar className="h-4 w-4" />}
              minLabel="3 mo"
              maxLabel="10 yrs"
              testId="tenure"
            />

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="payout-mode">Interest Payout</Label>
                <Select
                  value={values.payoutMode}
                  onValueChange={(v) =>
                    updateField("payoutMode", v as "cumulative" | "monthly" | "quarterly")
                  }
                >
                  <SelectTrigger id="payout-mode">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cumulative">Cumulative (At Maturity)</SelectItem>
                    <SelectItem value="monthly">Non-Cumulative (Monthly)</SelectItem>
                    <SelectItem value="quarterly">Non-Cumulative (Quarterly)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="compounding">Compounding</Label>
                <Select
                  value={values.compoundingFrequency}
                  disabled={values.payoutMode !== "cumulative"}
                  onValueChange={(v) =>
                    updateField(
                      "compoundingFrequency",
                      v as "monthly" | "quarterly" | "half-yearly" | "yearly",
                    )
                  }
                >
                  <SelectTrigger id="compounding" data-testid="select-compounding">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="quarterly">Quarterly (Indian Bank Std)</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="half-yearly">Half-Yearly</SelectItem>
                    <SelectItem value="yearly">Yearly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="tax-slab">Your Income Tax Slab ({TAX_YEAR_LABEL})</Label>
              <Select
                value={String(values.taxSlabRate)}
                onValueChange={(v) => updateField("taxSlabRate", Number(v))}
              >
                <SelectTrigger id="tax-slab">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TAX_SLAB_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={String(opt.value)}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3.5 bg-muted/20">
              <div className="space-y-0.5 pr-3">
                <Label htmlFor="senior-toggle" className="text-sm font-medium cursor-pointer">
                  Senior Citizen (60+ yrs)
                </Label>
                <p className="text-xs text-muted-foreground">
                  Adds +{DEPOSIT_TDS.seniorCitizenRateBonus.toFixed(2)}% rate &amp; raises TDS limit to{" "}
                  {formatINR(DEPOSIT_TDS.thresholdSenior)}/yr
                </p>
              </div>
              <Switch
                id="senior-toggle"
                checked={values.isSeniorCitizen}
                onCheckedChange={(checked) => updateField("isSeniorCitizen", checked)}
                data-testid="switch-senior-citizen"
              />
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card aria-live="polite">
            <CardHeader className="pb-3">
              <CardTitle>
                {values.payoutMode === "cumulative"
                  ? "Maturity Amount"
                  : values.payoutMode === "monthly"
                    ? "Monthly Interest Payout"
                    : "Quarterly Interest Payout"}
              </CardTitle>
              <CardDescription>
                Nominal rate: {formatPercent(result.effectiveNominalRate)} • True APY:{" "}
                <strong className="text-foreground">{formatPercent(result.effectiveAnnualYield)}</strong>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div
                className="text-4xl font-semibold tabular-nums tracking-tight"
                data-testid="text-maturity-amount"
              >
                {formatINR(
                  values.payoutMode === "cumulative" ? result.maturityAmount : result.periodicPayout,
                )}
              </div>

              {result.isTdsApplicable && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 flex gap-2.5 text-xs text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <strong>TDS Triggered ({TAX_YEAR_LABEL}):</strong> Year-1 interest (
                    {formatINR(result.year1Interest)}) exceeds the {formatINR(result.tdsThreshold)}{" "}
                    annual bank limit. Banks deduct 10% TDS (~{formatINR(result.estimatedTdsAnnual)}/yr) unless you submit{" "}
                    <strong>{DEPOSIT_TDS.nilDeclarationForm}</strong> (if eligible).
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <MetricCard
                  label="Principal Amount"
                  value={formatINR(result.principal)}
                  testId="text-principal"
                />
                <MetricCard
                  label="Total Interest"
                  value={formatINR(result.interestEarned)}
                  sublabel={`ROI: ${formatPercent(result.roiPercent)}`}
                  accent="success"
                  testId="text-interest-earned"
                />
                <MetricCard
                  label="Effective Annual Yield"
                  value={formatPercent(result.effectiveAnnualYield)}
                  tooltip="True annualized yield factoring in compounding frequency."
                  accent="primary"
                />
                <MetricCard
                  label="Post-Tax Yield"
                  value={formatPercent(result.postTaxYieldPercent)}
                  sublabel={`Tax est.: ${formatINR(result.estimatedTax)}`}
                  accent={values.taxSlabRate > 0 ? "warning" : "default"}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Year-wise Accrual Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={result.yearlySchedule}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="year"
                    stroke="hsl(var(--muted-foreground))"
                    tickFormatter={(v) => `Yr ${v}`}
                  />
                  <YAxis
                    stroke="hsl(var(--muted-foreground))"
                    tickFormatter={formatINRCompact}
                    width={68}
                  />
                  <Tooltip
                    contentStyle={CHART_TOOLTIP_STYLE}
                    itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                    labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                    labelFormatter={(v) => `Year ${v}`}
                    formatter={(value: number) => formatINR(value)}
                  />
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="closingBalance"
                    name="Balance"
                    stroke="hsl(var(--chart-1))"
                    fill="hsl(var(--chart-1))"
                    fillOpacity={0.2}
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="interestEarned"
                    name="Annual Interest"
                    stroke="hsl(var(--chart-2))"
                    fill="hsl(var(--chart-2))"
                    fillOpacity={0.18}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      </div>

      <FormulaAccordion
        description="Cumulative FDs use compound interest (quarterly compounding is standard in Indian banks). Effective Annual Yield (APY) is computed accurately instead of echoing the nominal rate."
        formula="Maturity = P × (1 + r / n)^(n × t)  |  APY = (1 + r / n)^n − 1"
        assumptions={[
          `FD interest is taxed annually on accrual at your slab rate under ${TAX_YEAR_LABEL} rules.`,
          `Sec 393 TDS threshold is ₹50,000/yr per bank (₹1,00,000/yr for senior citizens 60+). ${DEPOSIT_TDS.nilDeclarationForm} replaces Forms 15G/15H from April 1, 2026.`,
          "Non-cumulative payouts use simple periodic interest without reinvestment.",
        ]}
      />
    </div>
  );
}
