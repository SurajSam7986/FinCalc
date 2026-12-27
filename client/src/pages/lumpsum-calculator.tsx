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
import { Calendar, IndianRupee, Percent } from "lucide-react";
import {
  calculateLumpsum,
  formatINR,
  formatINRCompact,
  formatPercent,
  LUMPSUM_DEFAULTS,
} from "@shared/finance";
import { EQUITY_MF_TAX, TAX_YEAR_LABEL } from "@shared/constants/taxRates";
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

export default function LumpsumCalculator() {
  const { values, updateField, reset } = useUrlState(LUMPSUM_DEFAULTS, {
    compoundingFrequency: ["1", "2", "4", "12"] as const,
  });
  const { saveScenario, isCloud } = useSavedCalculations("lumpsum");

  const result = useMemo(() => calculateLumpsum(values), [values]);

  const handleExportCsv = () => {
    downloadCsv(
      "fincalc-lumpsum-growth.csv",
      ["Year", "Principal", "Returns", "Total Value", "Real Value", "Equivalent SIP Value"],
      result.yearlySchedule.map((r) => [
        r.year,
        r.principal,
        r.returns,
        r.total,
        r.realValue,
        r.equivalentSipTotal,
      ]),
    );
  };

  const handleSave = async (name: string) => {
    await saveScenario({
      type: "lumpsum",
      name,
      inputs: { ...values },
      summary: {
        "Principal": formatINR(result.principal),
        "Maturity Value": formatINR(values.applyTax ? result.postTaxFutureValue : result.futureValue),
        "Total Returns": formatINR(result.totalReturns),
        "vs Equiv. SIP": formatINR(result.equivalentSipFutureValue),
      },
    });
  };

  const sipAdvantage = result.futureValue - result.equivalentSipFutureValue;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Lump Sum Calculator</h1>
          <p className="text-muted-foreground mt-1">
            Project one-time investments with compounding frequency, inflation, LTCG tax, and SIP comparison
          </p>
        </div>
        <CalculatorToolbar
          calculatorLabel="Lumpsum"
          onReset={reset}
          onSave={handleSave}
          onExportCsv={handleExportCsv}
          isCloud={isCloud}
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Investment Details</CardTitle>
            <CardDescription>Configure your one-time investment assumptions</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <SliderNumberInput
              id="investment"
              label="Investment Amount"
              value={values.investment}
              onChange={(v) => updateField("investment", v)}
              min={0}
              max={100_000_000}
              sliderMin={10_000}
              sliderMax={10_000_000}
              step={10_000}
              prefix={<IndianRupee className="h-4 w-4" />}
              minLabel="₹10K"
              maxLabel="₹1Cr"
              testId="investment"
            />

            <SliderNumberInput
              id="return-rate"
              label="Expected Return (% p.a.)"
              value={values.returnRate}
              onChange={(v) => updateField("returnRate", v)}
              min={0}
              max={40}
              sliderMin={0}
              sliderMax={30}
              step={0.1}
              prefix={<Percent className="h-4 w-4" />}
              minLabel="0%"
              maxLabel="30%"
              testId="return-rate"
            />

            <SliderNumberInput
              id="time-period"
              label="Time Period (Years)"
              value={values.timePeriod}
              onChange={(v) => updateField("timePeriod", v)}
              min={1}
              max={50}
              sliderMin={1}
              sliderMax={30}
              step={1}
              integer
              prefix={<Calendar className="h-4 w-4" />}
              minLabel="1 yr"
              maxLabel="30 yrs"
              testId="time-period"
            />

            <div className="space-y-2">
              <Label htmlFor="compounding">Compounding Frequency</Label>
              <Select
                value={values.compoundingFrequency}
                onValueChange={(v) =>
                  updateField("compoundingFrequency", v as "1" | "2" | "4" | "12")
                }
              >
                <SelectTrigger id="compounding">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">Annually</SelectItem>
                  <SelectItem value="2">Half-Yearly</SelectItem>
                  <SelectItem value="4">Quarterly</SelectItem>
                  <SelectItem value="12">Monthly</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <SliderNumberInput
              id="lumpsum-inflation"
              label="Inflation Rate (%)"
              value={values.inflationRate}
              onChange={(v) => updateField("inflationRate", v)}
              min={0}
              max={20}
              sliderMax={12}
              step={0.5}
              suffix="%"
            />

            <div className="flex items-center justify-between rounded-lg border p-3.5 bg-muted/20">
              <div className="space-y-0.5 pr-3">
                <Label htmlFor="ls-tax-toggle" className="text-sm font-medium cursor-pointer">
                  Estimate Equity LTCG Tax ({TAX_YEAR_LABEL})
                </Label>
                <p className="text-xs text-muted-foreground">
                  {EQUITY_MF_TAX.ltcgRate}% on gains above {formatINR(EQUITY_MF_TAX.ltcgExemption)}/yr
                </p>
              </div>
              <Switch
                id="ls-tax-toggle"
                checked={values.applyTax}
                onCheckedChange={(checked) => updateField("applyTax", checked)}
              />
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card aria-live="polite">
            <CardHeader className="pb-3">
              <CardTitle>{values.applyTax ? "Post-Tax Maturity Value" : "Maturity Value"}</CardTitle>
              <CardDescription>
                Effective annual rate: {formatPercent(result.effectiveAnnualRate)} • {result.wealthMultiplier.toFixed(2)}× growth
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div
                className="text-4xl font-semibold tabular-nums tracking-tight"
                data-testid="text-maturity-value"
              >
                {formatINR(values.applyTax ? result.postTaxFutureValue : result.futureValue)}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <MetricCard
                  label="Principal Amount"
                  value={formatINR(result.principal)}
                  testId="text-principal"
                />
                <MetricCard
                  label="Total Returns"
                  value={formatINR(result.totalReturns)}
                  sublabel={`+${formatPercent(result.absoluteReturnPercent, 1)}`}
                  accent="success"
                  testId="text-total-returns"
                />
                <MetricCard
                  label="Today's Value (Real)"
                  value={formatINR(result.realFutureValue)}
                  sublabel={`At ${values.inflationRate}% inflation`}
                />
                <MetricCard
                  label={values.applyTax ? "Est. LTCG Tax" : "Equivalent SIP Value"}
                  value={formatINR(
                    values.applyTax ? result.estimatedTax : result.equivalentSipFutureValue,
                  )}
                  sublabel={
                    values.applyTax
                      ? `Gross: ${formatINRCompact(result.futureValue)}`
                      : `SIP of ${formatINR(result.equivalentMonthlySip)}/mo`
                  }
                  accent={values.applyTax ? "warning" : "primary"}
                />
              </div>

              {result.principal > 0 && (
                <div className="rounded-lg border bg-accent/40 p-3 text-xs text-muted-foreground">
                  <strong className="text-foreground">Lumpsum vs. Equivalent SIP:</strong>{" "}
                  Investing {formatINR(result.principal)} upfront earns{" "}
                  <strong className="text-foreground tabular-nums">{formatINR(Math.abs(sipAdvantage))}</strong>{" "}
                  {sipAdvantage >= 0 ? "more" : "less"} than spreading{" "}
                  {formatINR(result.equivalentMonthlySip)}/mo over {values.timePeriod} years at the same effective rate.
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Year-wise Breakdown (Stacked)</CardTitle>
          <CardDescription>Principal vs. compounded returns over {values.timePeriod} years</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <ResponsiveContainer width="100%" height={300}>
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
                width={72}
              />
              <Tooltip
                contentStyle={CHART_TOOLTIP_STYLE}
                itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                labelFormatter={(v) => `Year ${v}`}
                formatter={(value: number) => formatINR(value)}
              />
              <Legend />
              <Bar dataKey="principal" stackId="a" fill="hsl(var(--chart-1))" name="Principal" />
              <Bar
                dataKey="returns"
                stackId="a"
                fill="hsl(var(--chart-2))"
                name="Returns"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <FormulaAccordion
        description="Compound growth formula with selectable compounding frequency and fair equivalent-SIP comparison using the same effective annual yield."
        formula="FV = P × (1 + r / n)^(n × t)"
        assumptions={[
          "Stacked bars separate Principal and Returns accurately (fixing the previous overlapping bar chart).",
          "Equivalent SIP splits the same total principal evenly across all months over the selected tenure.",
          `Optional ${TAX_YEAR_LABEL} equity LTCG estimate applies ${EQUITY_MF_TAX.ltcgRate}% above ₹1.25L.`,
        ]}
      />
    </div>
  );
}
