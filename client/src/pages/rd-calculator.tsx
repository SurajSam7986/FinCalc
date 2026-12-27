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
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, Calendar, IndianRupee, Percent } from "lucide-react";
import {
  calculateRD,
  formatINR,
  formatINRCompact,
  formatPercent,
  RD_DEFAULTS,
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

export default function RDCalculator() {
  const { values, updateField, reset } = useUrlState(RD_DEFAULTS);
  const { saveScenario, isCloud } = useSavedCalculations("rd");

  const result = useMemo(() => calculateRD(values), [values]);

  const handleExportCsv = () => {
    downloadCsv(
      "fincalc-rd-schedule.csv",
      ["Year", "Cumulative Deposit", "Cumulative Interest", "Total Value"],
      result.yearlySchedule.map((r) => [
        r.year,
        r.cumulativeDeposit,
        r.cumulativeInterest,
        r.totalValue,
      ]),
    );
  };

  const handleSave = async (name: string) => {
    await saveScenario({
      type: "rd",
      name,
      inputs: { ...values },
      summary: {
        "Monthly Deposit": formatINR(result.monthlyDeposit),
        "Total Deposit": formatINR(result.totalDeposit),
        "Maturity Amount": formatINR(result.maturityAmount),
        "Interest Earned": formatINR(result.interestEarned),
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Recurring Deposit Calculator</h1>
          <p className="text-muted-foreground mt-1">
            Bank-verified Indian RD calculator using exact quarterly compounding on monthly installments
          </p>
        </div>
        <CalculatorToolbar
          calculatorLabel="RD"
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
            <CardDescription>Configure your monthly recurring deposit</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <SliderNumberInput
              id="monthly-deposit"
              label="Monthly Deposit"
              value={values.monthlyDeposit}
              onChange={(v) => updateField("monthlyDeposit", v)}
              min={0}
              max={10_000_000}
              sliderMin={500}
              sliderMax={100_000}
              step={500}
              prefix={<IndianRupee className="h-4 w-4" />}
              minLabel="₹500"
              maxLabel="₹1L"
              testId="monthly-deposit"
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
              sliderMin={6}
              sliderMax={120}
              step={1}
              integer
              prefix={<Calendar className="h-4 w-4" />}
              minLabel="6 mo"
              maxLabel="10 yrs"
              testId="tenure"
            />

            <div className="space-y-2">
              <Label htmlFor="rd-tax-slab">Your Income Tax Slab ({TAX_YEAR_LABEL})</Label>
              <Select
                value={String(values.taxSlabRate)}
                onValueChange={(v) => updateField("taxSlabRate", Number(v))}
              >
                <SelectTrigger id="rd-tax-slab">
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
                <Label htmlFor="rd-senior-toggle" className="text-sm font-medium cursor-pointer">
                  Senior Citizen (60+ yrs)
                </Label>
                <p className="text-xs text-muted-foreground">
                  Adds +{DEPOSIT_TDS.seniorCitizenRateBonus.toFixed(2)}% p.a. &amp; raises TDS limit to{" "}
                  {formatINR(DEPOSIT_TDS.thresholdSenior)}/yr
                </p>
              </div>
              <Switch
                id="rd-senior-toggle"
                checked={values.isSeniorCitizen}
                onCheckedChange={(checked) => updateField("isSeniorCitizen", checked)}
              />
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card aria-live="polite">
            <CardHeader className="pb-3">
              <CardTitle>Maturity Amount</CardTitle>
              <CardDescription>
                Effective rate: {formatPercent(result.effectiveNominalRate)} p.a. (compounded quarterly)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div
                className="text-4xl font-semibold tabular-nums tracking-tight"
                data-testid="text-maturity-amount"
              >
                {formatINR(values.taxSlabRate > 0 ? result.postTaxMaturity : result.maturityAmount)}
              </div>

              {result.isTdsApplicable && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 flex gap-2.5 text-xs text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <strong>TDS Alert ({TAX_YEAR_LABEL}):</strong> Estimated Year-1 interest (
                    {formatINR(result.year1Interest)}) exceeds {formatINR(result.tdsThreshold)}. Submit{" "}
                    <strong>{DEPOSIT_TDS.nilDeclarationForm}</strong> if your total tax liability is nil.
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <MetricCard
                  label="Total Deposit"
                  value={formatINR(result.totalDeposit)}
                  sublabel={`${values.tenureMonths} monthly installments`}
                  testId="text-total-deposit"
                />
                <MetricCard
                  label="Interest Earned"
                  value={formatINR(result.interestEarned)}
                  sublabel={`ROI: ${formatPercent(result.roiPercent)}`}
                  accent="success"
                  testId="text-interest-earned"
                />
                <MetricCard
                  label="Pre-Tax Maturity"
                  value={formatINR(result.maturityAmount)}
                />
                <MetricCard
                  label="Est. Income Tax"
                  value={formatINR(result.estimatedTax)}
                  sublabel={`Post-tax interest: ${formatINR(result.postTaxInterest)}`}
                  accent={values.taxSlabRate > 0 ? "warning" : "default"}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Deposit vs. Interest Growth</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={230}>
                <BarChart data={result.yearlySchedule}>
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
                  <Bar
                    dataKey="cumulativeDeposit"
                    stackId="rd"
                    name="Total Deposited"
                    fill="hsl(var(--chart-1))"
                  />
                  <Bar
                    dataKey="cumulativeInterest"
                    stackId="rd"
                    name="Interest Earned"
                    fill="hsl(var(--chart-2))"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      </div>

      <FormulaAccordion
        description="Uses the exact Indian bank recurring deposit formula where each monthly installment compounds quarterly for its remaining tenure (fixing the ~3× over-calculation bug in v1)."
        formula="M = Σ (k=1..n) [ P × (1 + r / 4)^(4 × (n − k + 1) / 12) ]"
        assumptions={[
          "Deposits are assumed to be made on the same date at the beginning of each month.",
          "Interest is compounded quarterly (standard for SBI, HDFC, ICICI, Axis, and Post Office RDs).",
          "Handles 0% interest rate and ₹0 deposit safely without NaN values.",
        ]}
      />
    </div>
  );
}
