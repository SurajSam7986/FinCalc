import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { Plus, Target, Trash2, TrendingUp, Wallet } from "lucide-react";
import { formatINR, formatINRCompact } from "@shared/finance";
import { useSavedCalculations } from "@/hooks/use-saved-calculations";
import { MetricCard } from "@/components/calculator/MetricCard";
import {
  CHART_TOOLTIP_ITEM_STYLE,
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
} from "@/components/calculator/ChartTooltip";

const GOALS_KEY = "fincalc_goals_v1";

interface FinancialGoal {
  id: string;
  name: string;
  category: "Home" | "Retirement" | "Education" | "Emergency" | "Wealth" | "Other";
  targetAmount: number;
  currentSaved: number;
  targetYear: number;
}

const DEFAULT_GOALS: FinancialGoal[] = [
  {
    id: "goal-emergency",
    name: "Emergency Fund (6 mo expenses)",
    category: "Emergency",
    targetAmount: 300_000,
    currentSaved: 180_000,
    targetYear: 2027,
  },
  {
    id: "goal-home",
    name: "Home Down Payment",
    category: "Home",
    targetAmount: 2_500_000,
    currentSaved: 850_000,
    targetYear: 2030,
  },
  {
    id: "goal-retire",
    name: "Retirement Corpus",
    category: "Retirement",
    targetAmount: 50_000_000,
    currentSaved: 3_500_000,
    targetYear: 2055,
  },
];

const COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

function loadGoals(): FinancialGoal[] {
  try {
    const raw = window.localStorage.getItem(GOALS_KEY);
    if (!raw) return DEFAULT_GOALS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_GOALS;
  } catch {
    return DEFAULT_GOALS;
  }
}

export default function GoalsDashboard() {
  const { allItems } = useSavedCalculations();
  const [goals, setGoals] = useState<FinancialGoal[]>(() => loadGoals());
  const [liabilities, setLiabilities] = useState<number>(() => {
    try {
      return Number(window.localStorage.getItem("fincalc_liabilities_v1")) || 0;
    } catch {
      return 0;
    }
  });
  const [addOpen, setAddOpen] = useState(false);
  const [draft, setDraft] = useState({
    name: "",
    category: "Wealth" as FinancialGoal["category"],
    targetAmount: 1_000_000,
    currentSaved: 100_000,
    targetYear: 2032,
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(GOALS_KEY, JSON.stringify(goals));
    } catch {
      // ignore
    }
  }, [goals]);

  useEffect(() => {
    try {
      window.localStorage.setItem("fincalc_liabilities_v1", String(liabilities));
    } catch {
      // ignore
    }
  }, [liabilities]);

  const totalAssets = useMemo(
    () => goals.reduce((sum, g) => sum + Math.max(0, g.currentSaved), 0),
    [goals],
  );
  const totalTarget = useMemo(
    () => goals.reduce((sum, g) => sum + Math.max(0, g.targetAmount), 0),
    [goals],
  );
  const netWorth = totalAssets - liabilities;
  const overallProgress = totalTarget > 0 ? Math.min(100, (totalAssets / totalTarget) * 100) : 0;

  const pieData = useMemo(() => {
    const map = new Map<string, number>();
    for (const g of goals) {
      map.set(g.category, (map.get(g.category) ?? 0) + Math.max(0, g.currentSaved));
    }
    return Array.from(map.entries())
      .filter(([, v]) => v > 0)
      .map(([name, value], i) => ({ name, value, color: COLORS[i % COLORS.length] }));
  }, [goals]);

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) return;
    setGoals((prev) => [
      ...prev,
      {
        id: `goal-${Date.now()}`,
        name: draft.name.trim(),
        category: draft.category,
        targetAmount: Math.max(1_000, draft.targetAmount),
        currentSaved: Math.max(0, draft.currentSaved),
        targetYear: Math.max(2026, draft.targetYear),
      },
    ]);
    setDraft({ name: "", category: "Wealth", targetAmount: 1_000_000, currentSaved: 100_000, targetYear: 2032 });
    setAddOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Goals &amp; Net Worth Overview</h1>
          <p className="text-muted-foreground mt-1">
            Track life goals, readiness progress, liabilities, and saved FinCalc scenarios in one place
          </p>
        </div>
        <Button onClick={() => setAddOpen(true)} className="gap-1.5 self-start" data-testid="button-add-goal">
          <Plus className="h-4 w-4" />
          Add Financial Goal
        </Button>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Estimated Net Worth"
          value={formatINRCompact(netWorth)}
          sublabel={formatINR(netWorth)}
          accent={netWorth >= 0 ? "success" : "warning"}
          testId="text-net-worth"
        />
        <MetricCard
          label="Total Goal Assets"
          value={formatINRCompact(totalAssets)}
          sublabel={`Across ${goals.length} goals`}
          accent="primary"
        />
        <MetricCard
          label="Total Goal Target"
          value={formatINRCompact(totalTarget)}
          sublabel={`${overallProgress.toFixed(1)}% funded`}
        />
        <div className="rounded-lg border bg-muted/30 p-3.5 space-y-1.5">
          <Label htmlFor="liab-input" className="text-xs font-medium text-muted-foreground flex items-center gap-1">
            <Wallet className="h-3.5 w-3.5" />
            Total Loans / Liabilities (₹)
          </Label>
          <Input
            id="liab-input"
            type="number"
            min={0}
            value={liabilities}
            onChange={(e) => setLiabilities(Math.max(0, Number(e.target.value) || 0))}
            className="h-8 text-right tabular-nums"
          />
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5 text-primary" />
              Goal Readiness Tracker
            </CardTitle>
            <CardDescription>Stored locally in your browser — update saved amounts anytime</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {goals.length === 0 ? (
              <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                No goals added yet. Click <strong>Add Financial Goal</strong> to start planning.
              </div>
            ) : (
              goals.map((g) => {
                const pct = g.targetAmount > 0 ? Math.min(100, (g.currentSaved / g.targetAmount) * 100) : 0;
                const remaining = Math.max(0, g.targetAmount - g.currentSaved);
                return (
                  <div key={g.id} className="rounded-lg border p-4 space-y-2.5 bg-card">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm">{g.name}</span>
                          <Badge variant="outline" className="text-[10px]">
                            {g.category}
                          </Badge>
                          <Badge variant="secondary" className="text-[10px] tabular-nums">
                            Target {g.targetYear}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                          {formatINR(g.currentSaved)} saved of {formatINR(g.targetAmount)} •{" "}
                          {remaining === 0 ? "Goal funded!" : `${formatINRCompact(remaining)} to go`}
                        </p>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-destructive hover:text-destructive shrink-0"
                        onClick={() => setGoals((prev) => prev.filter((item) => item.id !== g.id))}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <div className="flex items-center gap-3">
                      <Progress value={pct} className="h-2 flex-1" />
                      <span className="text-xs font-semibold tabular-nums w-12 text-right">
                        {pct.toFixed(0)}%
                      </span>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <Label htmlFor={`saved-${g.id}`} className="text-[11px] text-muted-foreground">
                        Update saved (₹):
                      </Label>
                      <Input
                        id={`saved-${g.id}`}
                        type="number"
                        min={0}
                        value={g.currentSaved}
                        onChange={(e) => {
                          const next = Math.max(0, Number(e.target.value) || 0);
                          setGoals((prev) =>
                            prev.map((item) => (item.id === g.id ? { ...item, currentSaved: next } : item)),
                          );
                        }}
                        className="h-7 w-32 text-right text-xs tabular-nums"
                      />
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Goal Allocation</CardTitle>
            </CardHeader>
            <CardContent>
              {pieData.length === 0 ? (
                <p className="text-xs text-muted-foreground py-8 text-center">Add savings to view allocation chart.</p>
              ) : (
                <ResponsiveContainer width="100%" height={230}>
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={78} paddingAngle={2}>
                      {pieData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={CHART_TOOLTIP_STYLE}
                      itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                      labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                      formatter={(v: number) => formatINR(v)}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" />
                Saved Calculator Scenarios
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-semibold tabular-nums">{allItems.length}</div>
              <p className="text-xs text-muted-foreground mt-1">
                Bookmarks across all calculators (click <strong>Saved</strong> in header to inspect or compare).
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleAddGoal}>
            <DialogHeader>
              <DialogTitle>Add Financial Goal</DialogTitle>
              <DialogDescription>Track a target amount and progress directly in your browser.</DialogDescription>
            </DialogHeader>
            <div className="py-4 space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="goal-name">Goal Name</Label>
                <Input
                  id="goal-name"
                  required
                  value={draft.name}
                  onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g., Child Higher Education"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <Select
                    value={draft.category}
                    onValueChange={(v) => setDraft((p) => ({ ...p, category: v as FinancialGoal["category"] }))}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {["Home", "Retirement", "Education", "Emergency", "Wealth", "Other"].map((c) => (
                        <SelectItem key={c} value={c}>{c}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="goal-year">Target Year</Label>
                  <Input
                    id="goal-year"
                    type="number"
                    min={2026}
                    max={2080}
                    value={draft.targetYear}
                    onChange={(e) => setDraft((p) => ({ ...p, targetYear: Number(e.target.value) || 2030 }))}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="goal-target">Target Amount (₹)</Label>
                  <Input
                    id="goal-target"
                    type="number"
                    min={1000}
                    value={draft.targetAmount}
                    onChange={(e) => setDraft((p) => ({ ...p, targetAmount: Number(e.target.value) || 0 }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="goal-saved">Already Saved (₹)</Label>
                  <Input
                    id="goal-saved"
                    type="number"
                    min={0}
                    value={draft.currentSaved}
                    onChange={(e) => setDraft((p) => ({ ...p, currentSaved: Number(e.target.value) || 0 }))}
                  />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button type="submit">Add Goal</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
