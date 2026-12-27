import { useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import { CheckCircle2, IndianRupee, Receipt } from "lucide-react";
import {
  calculateIncomeTaxComparison,
  formatINR,
  formatINRCompact,
  formatPercent,
  TAX_DEFAULTS,
} from "@shared/finance";
import { TAX_YEAR_LABEL } from "@shared/constants/taxRates";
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

export default function TaxCalculator() {
  const { values, updateField, reset } = useUrlState(TAX_DEFAULTS, {
    ageGroup: ["below60", "senior60to79", "superSenior80Plus"] as const,
  });
  const { saveScenario, isCloud } = useSavedCalculations("tax");

  const result = useMemo(() => calculateIncomeTaxComparison(values), [values]);

  const compareChartData = [
    {
      metric: "Taxable Income",
      "New Regime": result.newRegime.taxableIncome,
      "Old Regime": result.oldRegime.taxableIncome,
    },
    {
      metric: "Total Tax",
      "New Regime": result.newRegime.totalTax,
      "Old Regime": result.oldRegime.totalTax,
    },
  ];

  const handleExportCsv = () => {
    downloadCsv(
      "fincalc-income-tax-fy2627.csv",
      ["Metric", "New Regime (Default)", "Old Regime"],
      [
        ["Gross Income", result.newRegime.grossIncome, result.oldRegime.grossIncome],
        ["Total Deductions", result.newRegime.totalDeductions, result.oldRegime.totalDeductions],
        ["Taxable Income", result.newRegime.taxableIncome, result.oldRegime.taxableIncome],
        ["Slab Tax", result.newRegime.slabTax, result.oldRegime.slabTax],
        ["Rebate", result.newRegime.rebate, result.oldRegime.rebate],
        ["Marginal Relief", result.newRegime.marginalRelief, result.oldRegime.marginalRelief],
        ["Surcharge", result.newRegime.surcharge, result.oldRegime.surcharge],
        ["4% Cess", result.newRegime.cess, result.oldRegime.cess],
        ["Total Tax Payable", result.newRegime.totalTax, result.oldRegime.totalTax],
        ["Monthly Take-Home (pre-PF)", result.newRegime.monthlyTakeHome, result.oldRegime.monthlyTakeHome],
      ],
    );
  };

  const handleSave = async (name: string) => {
    await saveScenario({
      type: "tax",
      name,
      inputs: { ...values },
      summary: {
        "Recommended": result.recommended === "new" ? "New Regime" : result.recommended === "old" ? "Old Regime" : "Tie",
        "New Tax": formatINR(result.newRegime.totalTax),
        "Old Tax": formatINR(result.oldRegime.totalTax),
        "Tax Saved": formatINR(result.savings),
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <Badge variant="secondary" className="mb-1 gap-1">
            <Receipt className="h-3.5 w-3.5 text-primary" />
            Income Tax Act, 2025 • {TAX_YEAR_LABEL}
          </Badge>
          <h1 className="text-3xl font-semibold tracking-tight">Income Tax Comparator</h1>
          <p className="text-muted-foreground mt-1">
            Old vs. New Regime side-by-side with ₹75K standard deduction, ₹12L rebate, and marginal relief
          </p>
        </div>
        <CalculatorToolbar
          calculatorLabel="Tax"
          onReset={reset}
          onSave={handleSave}
          onExportCsv={handleExportCsv}
          isCloud={isCloud}
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Income &amp; Deductions</CardTitle>
            <CardDescription>Deductions below apply to Old Regime comparison only</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <SliderNumberInput
              id="tax-salary"
              label="Annual Gross Salary / Income"
              value={values.annualSalary}
              onChange={(v) => updateField("annualSalary", v)}
              min={0}
              max={100_000_000}
              sliderMin={300_000}
              sliderMax={5_000_000}
              step={25_000}
              prefix={<IndianRupee className="h-4 w-4" />}
              minLabel="₹3L"
              maxLabel="₹50L"
            />

            <div className="grid sm:grid-cols-2 gap-4">
              <SliderNumberInput
                id="tax-other"
                label="Other Income"
                value={values.otherIncome}
                onChange={(v) => updateField("otherIncome", v)}
                min={0}
                max={50_000_000}
                step={10_000}
                hideSlider
                compact
              />
              <SliderNumberInput
                id="tax-interest"
                label="FD / Savings Interest"
                value={values.interestIncome}
                onChange={(v) => updateField("interestIncome", v)}
                min={0}
                max={10_000_000}
                step={5_000}
                hideSlider
                compact
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4 items-center">
              <div className="space-y-1.5">
                <Label htmlFor="tax-age">Age Bracket</Label>
                <Select
                  value={values.ageGroup}
                  onValueChange={(v) =>
                    updateField("ageGroup", v as "below60" | "senior60to79" | "superSenior80Plus")
                  }
                >
                  <SelectTrigger id="tax-age">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="below60">Below 60 yrs</SelectItem>
                    <SelectItem value="senior60to79">Senior (60–79 yrs)</SelectItem>
                    <SelectItem value="superSenior80Plus">Super Senior (80+ yrs)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/20 mt-4 sm:mt-5">
                <Label htmlFor="tax-salaried" className="text-xs font-medium cursor-pointer">
                  Salaried (Std Ded.)
                </Label>
                <Switch
                  id="tax-salaried"
                  checked={values.isSalaried}
                  onCheckedChange={(c) => updateField("isSalaried", c)}
                />
              </div>
            </div>

            <div className="border-t pt-4 space-y-4">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Old Regime Deductions &amp; Exemptions
              </p>
              <div className="grid sm:grid-cols-2 gap-4">
                <SliderNumberInput
                  id="tax-80c"
                  label="Sec 80C (max ₹1.5L)"
                  value={values.deduction80C}
                  onChange={(v) => updateField("deduction80C", v)}
                  min={0}
                  max={150_000}
                  step={5_000}
                  hideSlider
                  compact
                />
                <SliderNumberInput
                  id="tax-80d"
                  label="Sec 80D Health (max ₹1L)"
                  value={values.deduction80D}
                  onChange={(v) => updateField("deduction80D", v)}
                  min={0}
                  max={100_000}
                  step={5_000}
                  hideSlider
                  compact
                />
                <SliderNumberInput
                  id="tax-nps"
                  label="NPS 80CCD(1B) (max ₹50K)"
                  value={values.deduction80CCD1B}
                  onChange={(v) => updateField("deduction80CCD1B", v)}
                  min={0}
                  max={50_000}
                  step={5_000}
                  hideSlider
                  compact
                />
                <SliderNumberInput
                  id="tax-24b"
                  label="Home Loan 24(b) (max ₹2L)"
                  value={values.homeLoanInterest24b}
                  onChange={(v) => updateField("homeLoanInterest24b", v)}
                  min={0}
                  max={200_000}
                  step={10_000}
                  hideSlider
                  compact
                />
                <SliderNumberInput
                  id="tax-hra"
                  label="HRA Exemption"
                  value={values.hraExemption}
                  onChange={(v) => updateField("hraExemption", v)}
                  min={0}
                  max={5_000_000}
                  step={10_000}
                  hideSlider
                  compact
                />
                <SliderNumberInput
                  id="tax-other-ded"
                  label="Other Deductions"
                  value={values.otherDeductions}
                  onChange={(v) => updateField("otherDeductions", v)}
                  min={0}
                  max={5_000_000}
                  step={5_000}
                  hideSlider
                  compact
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card aria-live="polite">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <CardTitle>Recommended Regime</CardTitle>
                <Badge variant="default" className="gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {result.recommended === "new"
                    ? "New Regime Wins"
                    : result.recommended === "old"
                      ? "Old Regime Wins"
                      : "Both Equal"}
                </Badge>
              </div>
              <CardDescription>
                {result.savings > 0
                  ? `Saves ${formatINR(result.savings)} per year (${formatINR(result.savings / 12)}/mo)`
                  : "Zero tax difference at current inputs"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-2 gap-3">
                <div className={`rounded-lg border p-4 ${result.recommended === "new" ? "border-primary bg-primary/5" : "bg-muted/20"}`}>
                  <div className="text-xs font-medium text-muted-foreground">New Regime (Default)</div>
                  <div className="text-2xl sm:text-3xl font-semibold tabular-nums mt-1">
                    {formatINR(result.newRegime.totalTax)}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    Eff. rate: {formatPercent(result.newRegime.effectiveRate)}
                  </div>
                  <div className="text-xs font-medium mt-2">
                    {formatINR(result.newRegime.monthlyTakeHome)}/mo take-home*
                  </div>
                </div>

                <div className={`rounded-lg border p-4 ${result.recommended === "old" ? "border-primary bg-primary/5" : "bg-muted/20"}`}>
                  <div className="text-xs font-medium text-muted-foreground">Old Regime</div>
                  <div className="text-2xl sm:text-3xl font-semibold tabular-nums mt-1">
                    {formatINR(result.oldRegime.totalTax)}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    Eff. rate: {formatPercent(result.oldRegime.effectiveRate)}
                  </div>
                  <div className="text-xs font-medium mt-2">
                    {formatINR(result.oldRegime.monthlyTakeHome)}/mo take-home*
                  </div>
                </div>
              </div>

              {result.newRegime.marginalRelief > 0 && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
                  <strong>Marginal Relief Applied:</strong> New Regime saved you{" "}
                  <strong className="tabular-nums">{formatINR(result.newRegime.marginalRelief)}</strong> because your taxable income sits just above ₹12L.
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <MetricCard
                  label="New Taxable Income"
                  value={formatINRCompact(result.newRegime.taxableIncome)}
                  sublabel={`Deducted: ${formatINRCompact(result.newRegime.totalDeductions)}`}
                />
                <MetricCard
                  label="Old Taxable Income"
                  value={formatINRCompact(result.oldRegime.taxableIncome)}
                  sublabel={`Deducted: ${formatINRCompact(result.oldRegime.totalDeductions)}`}
                />
              </div>

              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={compareChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="metric" stroke="hsl(var(--muted-foreground))" />
                  <YAxis stroke="hsl(var(--muted-foreground))" tickFormatter={formatINRCompact} width={70} />
                  <Tooltip
                    contentStyle={CHART_TOOLTIP_STYLE}
                    itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                    labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                    formatter={(value: number) => formatINR(value)}
                  />
                  <Legend />
                  <Bar dataKey="New Regime" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Old Regime" fill="hsl(var(--chart-3))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {[
          { title: "New Regime Slab Breakdown", data: result.newRegime },
          { title: "Old Regime Slab Breakdown", data: result.oldRegime },
        ].map(({ title, data }) => (
          <Card key={title}>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{title}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-2 font-medium">Slab</th>
                      <th className="text-right p-2 font-medium">Rate</th>
                      <th className="text-right p-2 font-medium">Taxable</th>
                      <th className="text-right p-2 font-medium">Tax</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.slabBreakdown.map((s) => (
                      <tr key={s.label} className="border-b last:border-b-0">
                        <td className="p-2 tabular-nums">{s.label}</td>
                        <td className="p-2 text-right tabular-nums">{s.rate}%</td>
                        <td className="p-2 text-right tabular-nums">{formatINR(s.taxableAmount)}</td>
                        <td className="p-2 text-right tabular-nums font-medium">{formatINR(s.tax)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-muted/40 font-medium">
                    <tr>
                      <td className="p-2" colSpan={3}>Rebate / Marginal Relief</td>
                      <td className="p-2 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                        −{formatINR(data.rebate + data.marginalRelief)}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-2" colSpan={3}>Surcharge + 4% Cess</td>
                      <td className="p-2 text-right tabular-nums">{formatINR(data.surcharge + data.cess)}</td>
                    </tr>
                    <tr className="border-t font-semibold">
                      <td className="p-2" colSpan={3}>Total Tax Payable</td>
                      <td className="p-2 text-right tabular-nums">{formatINR(data.totalTax)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <FormulaAccordion
        description={`Compares FY 2026–27 (${TAX_YEAR_LABEL}) New Tax Regime (Income Tax Act, 2025) against the Old Tax Regime including rebate, marginal relief above ₹12L, surcharge marginal relief, and 4% Health & Education Cess.`}
        formula="New Regime: Nil ≤ ₹4L, 5% ₹4–8L, 10% ₹8–12L, 15% ₹12–16L, 20% ₹16–20L, 25% ₹20–24L, 30% > ₹24L"
        assumptions={[
          "Salaried individuals get ₹75,000 standard deduction in New Regime (nil tax up to ₹12.75L gross salary) and ₹50,000 in Old Regime.",
          "Marginal relief prevents tax just above ₹12L taxable income from exceeding the incremental income over ₹12L.",
          "*Monthly take-home shown is pre-PF/professional tax.",
        ]}
      />
    </div>
  );
}
