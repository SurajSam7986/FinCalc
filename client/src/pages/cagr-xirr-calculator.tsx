import { useMemo, useRef, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, Calendar, IndianRupee, Plus, Trash2, Upload } from "lucide-react";
import {
  CAGR_DEFAULTS,
  calculateCAGR,
  calculateXIRR,
  formatINR,
  formatINRCompact,
  formatPercent,
  XIRR_DEFAULTS,
  type XIRRCashflow,
} from "@shared/finance";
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
import { useToast } from "@/hooks/use-toast";
import { downloadCsv } from "@/lib/export-csv";

function parseCashflowCsv(text: string): XIRRCashflow[] {
  const rows: XIRRCashflow[] = [];
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    const parts = line.split(/[,\t;]+/).map((p) => p.replace(/^"|"$/g, "").trim());
    if (parts.length < 2) continue;
    const [rawDate, rawAmt] = parts;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) continue;
    const amt = Number(rawAmt.replace(/[₹,\s]/g, ""));
    if (!Number.isFinite(amt) || amt === 0) continue;
    rows.push({ date: rawDate, amount: amt });
  }
  return rows;
}

export default function CagrXirrCalculator() {
  const [tab, setTab] = useState<"cagr" | "xirr">("cagr");
  const [cagr, setCagr] = useState(CAGR_DEFAULTS);
  const [cashflows, setCashflows] = useState<XIRRCashflow[]>(XIRR_DEFAULTS.cashflows);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const { toast } = useToast();

  const { saveScenario: saveCagr, isCloud } = useSavedCalculations("cagr");
  const { saveScenario: saveXirr } = useSavedCalculations("xirr");

  const cagrResult = useMemo(() => calculateCAGR(cagr), [cagr]);
  const xirrResult = useMemo(() => calculateXIRR({ cashflows }), [cashflows]);

  const handleImportCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseCashflowCsv(text);
    if (parsed.length < 2) {
      toast({
        title: "Invalid CSV",
        description: "Provide at least 2 rows formatted as YYYY-MM-DD,amount (negative = outflow).",
        variant: "destructive",
      });
    } else {
      setCashflows(parsed);
      toast({ title: `Imported ${parsed.length} cashflows` });
    }
    e.target.value = "";
  };

  const handleExportCsv = () => {
    if (tab === "cagr") {
      downloadCsv(
        "fincalc-cagr-schedule.csv",
        ["Year", "Projected Value"],
        cagrResult.yearlySchedule.map((r) => [r.year, r.projectedValue]),
      );
    } else {
      downloadCsv(
        "fincalc-xirr-cashflows.csv",
        ["Date", "Amount"],
        cashflows.map((cf) => [cf.date, cf.amount]),
      );
    }
  };

  const handleSave = async (name: string) => {
    if (tab === "cagr") {
      await saveCagr({
        type: "cagr",
        name,
        inputs: { ...cagr },
        summary: {
          "CAGR": formatPercent(cagrResult.cagrPercent),
          "Initial": formatINRCompact(cagr.initialValue),
          "Final": formatINRCompact(cagr.finalValue),
          "Multiple": `${cagrResult.multiple.toFixed(2)}×`,
        },
      });
    } else {
      await saveXirr({
        type: "xirr",
        name,
        inputs: { cashflows },
        summary: {
          "XIRR": xirrResult.xirrPercent !== null ? formatPercent(xirrResult.xirrPercent) : "N/A",
          "Invested": formatINRCompact(xirrResult.totalInvested),
          "Redeemed": formatINRCompact(xirrResult.totalRedeemed),
          "Net Gain": formatINRCompact(xirrResult.netGain),
        },
      });
    }
  };

  const updateCashflow = (idx: number, patch: Partial<XIRRCashflow>) => {
    setCashflows((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">CAGR &amp; XIRR Calculator</h1>
          <p className="text-muted-foreground mt-1">
            Measure smooth annualized growth (CAGR) or true return on irregular cashflows (XIRR + CSV import)
          </p>
        </div>
        <CalculatorToolbar
          calculatorLabel={tab.toUpperCase()}
          onReset={() => (tab === "cagr" ? setCagr(CAGR_DEFAULTS) : setCashflows(XIRR_DEFAULTS.cashflows))}
          onSave={handleSave}
          onExportCsv={handleExportCsv}
          isCloud={isCloud}
        />
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as "cagr" | "xirr")}>
        <TabsList className="grid w-full max-w-sm grid-cols-2">
          <TabsTrigger value="cagr">CAGR (Lumpsum)</TabsTrigger>
          <TabsTrigger value="xirr">XIRR (Cashflows)</TabsTrigger>
        </TabsList>

        <TabsContent value="cagr" className="mt-6 space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Investment Growth Inputs</CardTitle>
                <CardDescription>Calculate annualized growth rate between two values</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <SliderNumberInput
                  id="cagr-init"
                  label="Initial Value"
                  value={cagr.initialValue}
                  onChange={(v) => setCagr((p) => ({ ...p, initialValue: v }))}
                  min={0}
                  max={500_000_000}
                  sliderMin={10_000}
                  sliderMax={10_000_000}
                  step={10_000}
                  prefix={<IndianRupee className="h-4 w-4" />}
                  minLabel="₹10K"
                  maxLabel="₹1Cr"
                />
                <SliderNumberInput
                  id="cagr-final"
                  label="Final Value"
                  value={cagr.finalValue}
                  onChange={(v) => setCagr((p) => ({ ...p, finalValue: v }))}
                  min={0}
                  max={1_000_000_000}
                  sliderMin={10_000}
                  sliderMax={25_000_000}
                  step={10_000}
                  prefix={<IndianRupee className="h-4 w-4" />}
                  minLabel="₹10K"
                  maxLabel="₹2.5Cr"
                />
                <SliderNumberInput
                  id="cagr-years"
                  label="Duration (Years)"
                  value={cagr.years}
                  onChange={(v) => setCagr((p) => ({ ...p, years: v }))}
                  min={0.5}
                  max={50}
                  sliderMin={1}
                  sliderMax={30}
                  step={0.5}
                  prefix={<Calendar className="h-4 w-4" />}
                  minLabel="1 yr"
                  maxLabel="30 yrs"
                />
              </CardContent>
            </Card>

            <Card aria-live="polite">
              <CardHeader className="pb-3">
                <CardTitle>Compound Annual Growth Rate</CardTitle>
                <CardDescription>Smoothed yearly rate of return</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="text-4xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400" data-testid="text-cagr-percent">
                  {formatPercent(cagrResult.cagrPercent)}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <MetricCard
                    label="Absolute Return"
                    value={formatINR(cagrResult.absoluteReturn)}
                    accent={cagrResult.absoluteReturn >= 0 ? "success" : "warning"}
                  />
                  <MetricCard
                    label="Absolute Return (%)"
                    value={formatPercent(cagrResult.absoluteReturnPercent)}
                  />
                  <MetricCard
                    label="Growth Multiple"
                    value={`${cagrResult.multiple.toFixed(2)}×`}
                    accent="primary"
                  />
                  <MetricCard
                    label="Tenure"
                    value={`${cagr.years} yrs`}
                  />
                </div>
                <ResponsiveContainer width="100%" height={200}>
                  <AreaChart data={cagrResult.yearlySchedule}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="year" stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => `Yr ${v}`} />
                    <YAxis stroke="hsl(var(--muted-foreground))" tickFormatter={formatINRCompact} width={72} />
                    <Tooltip
                      contentStyle={CHART_TOOLTIP_STYLE}
                      itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                      labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                      labelFormatter={(v) => `Year ${v}`}
                      formatter={(v: number) => formatINR(v)}
                    />
                    <Area
                      type="monotone"
                      dataKey="projectedValue"
                      name="Implied Value"
                      stroke="hsl(var(--chart-2))"
                      fill="hsl(var(--chart-2))"
                      fillOpacity={0.2}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="xirr" className="mt-6 space-y-6">
          <div className="grid lg:grid-cols-5 gap-6">
            <Card className="lg:col-span-3">
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
                <div>
                  <CardTitle>Cashflows (Date &amp; Amount)</CardTitle>
                  <CardDescription>Use negative (−) for investments, positive (+) for redemptions/current value</CardDescription>
                </div>
                <div className="flex gap-2">
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".csv,.txt"
                    className="hidden"
                    onChange={handleImportCsvFile}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5"
                    onClick={() => fileRef.current?.click()}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Import CSV
                  </Button>
                  <Button
                    size="sm"
                    className="gap-1.5"
                    onClick={() =>
                      setCashflows((prev) => [
                        ...prev,
                        { date: new Date().toISOString().slice(0, 10), amount: -10_000 },
                      ])
                    }
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Row
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                  {cashflows.map((row, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <Input
                        type="date"
                        value={row.date}
                        onChange={(e) => updateCashflow(idx, { date: e.target.value })}
                        className="w-40 tabular-nums h-9"
                      />
                      <Input
                        type="number"
                        value={row.amount}
                        onChange={(e) =>
                          updateCashflow(idx, { amount: Number(e.target.value) || 0 })
                        }
                        className="flex-1 text-right tabular-nums h-9"
                        placeholder="-50000"
                      />
                      <Badge
                        variant="outline"
                        className={
                          row.amount < 0
                            ? "text-amber-600 dark:text-amber-400 shrink-0 w-16 justify-center"
                            : "text-emerald-600 dark:text-emerald-400 shrink-0 w-16 justify-center"
                        }
                      >
                        {row.amount < 0 ? "Outflow" : "Inflow"}
                      </Badge>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-9 w-9 shrink-0 text-destructive hover:text-destructive"
                        disabled={cashflows.length <= 2}
                        onClick={() => setCashflows((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-muted-foreground mt-3">
                  CSV format: <code>YYYY-MM-DD,amount</code> (one transaction per line, e.g. <code>2024-01-15,-25000</code>).
                </p>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2" aria-live="polite">
              <CardHeader className="pb-3">
                <CardTitle>Annualized XIRR</CardTitle>
                <CardDescription>Newton-Raphson solver with bisection fallback</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-4xl font-semibold tabular-nums text-primary" data-testid="text-xirr-percent">
                  {xirrResult.xirrPercent !== null ? formatPercent(xirrResult.xirrPercent) : "—"}
                </div>

                {xirrResult.error && (
                  <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 flex gap-2 text-xs text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{xirrResult.error}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <MetricCard label="Total Invested" value={formatINR(xirrResult.totalInvested)} />
                  <MetricCard label="Total Redeemed" value={formatINR(xirrResult.totalRedeemed)} accent="primary" />
                  <MetricCard
                    label="Net Gain"
                    value={formatINR(xirrResult.netGain)}
                    accent={xirrResult.netGain >= 0 ? "success" : "warning"}
                  />
                  <MetricCard
                    label="Abs. Return"
                    value={formatPercent(xirrResult.absoluteReturnPercent)}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <FormulaAccordion
        description="CAGR measures steady compound growth for single investments; XIRR finds the exact internal rate of return for irregular dated cashflows (matching Excel/Google Sheets XIRR)."
        formula="CAGR = (FV / PV)^(1/n) − 1  |  XIRR: Σ [ CF_i / (1 + r)^((d_i − d_0) / 365) ] = 0"
        assumptions={[
          "Include your current portfolio value as a final positive inflow dated today.",
          "XIRR uses exact 365-day year fraction convention with bisection fallback for hard-to-converge series.",
        ]}
      />
    </div>
  );
}
