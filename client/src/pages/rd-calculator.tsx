import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { IndianRupee, Calendar, Percent } from "lucide-react";

export default function RDCalculator() {
  const [monthlyDeposit, setMonthlyDeposit] = useState(5000);
  const [interestRate, setInterestRate] = useState(7);
  const [tenure, setTenure] = useState(12);

  const calculateMaturityAmount = () => {
    const P = monthlyDeposit;
    const n = tenure;
    const r = interestRate / 100 / 4;
    
    const maturityAmount = P * n + P * ((n * (n + 1)) / 2) * r;
    return maturityAmount;
  };

  const maturityAmount = calculateMaturityAmount();
  const totalDeposit = monthlyDeposit * tenure;
  const interestEarned = maturityAmount - totalDeposit;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">Recurring Deposit Calculator</h1>
        <p className="text-muted-foreground mt-1">Calculate your RD maturity amount with regular monthly deposits</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Deposit Details</CardTitle>
            <CardDescription>Enter your RD information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="monthly-deposit">Monthly Deposit</Label>
                <div className="flex items-center gap-2">
                  <IndianRupee className="h-4 w-4 text-muted-foreground" />
                  <Input
                    id="monthly-deposit"
                    type="number"
                    value={monthlyDeposit}
                    onChange={(e) => setMonthlyDeposit(Number(e.target.value) || 0)}
                    className="w-32 text-right tabular-nums"
                    data-testid="input-monthly-deposit"
                  />
                </div>
              </div>
              <Slider
                value={[monthlyDeposit]}
                onValueChange={([value]) => setMonthlyDeposit(value)}
                min={500}
                max={50000}
                step={500}
                data-testid="slider-monthly-deposit"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>₹500</span>
                <span>₹50K</span>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="interest-rate">Interest Rate (% p.a.)</Label>
                <div className="flex items-center gap-2">
                  <Percent className="h-4 w-4 text-muted-foreground" />
                  <Input
                    id="interest-rate"
                    type="number"
                    value={interestRate}
                    onChange={(e) => setInterestRate(Number(e.target.value) || 0)}
                    className="w-24 text-right tabular-nums"
                    step="0.1"
                    data-testid="input-interest-rate"
                  />
                </div>
              </div>
              <Slider
                value={[interestRate]}
                onValueChange={([value]) => setInterestRate(value)}
                min={3}
                max={12}
                step={0.1}
                data-testid="slider-interest-rate"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>3%</span>
                <span>12%</span>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="tenure">Tenure (Months)</Label>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <Input
                    id="tenure"
                    type="number"
                    value={tenure}
                    onChange={(e) => setTenure(Number(e.target.value) || 0)}
                    className="w-24 text-right tabular-nums"
                    data-testid="input-tenure"
                  />
                </div>
              </div>
              <Slider
                value={[tenure]}
                onValueChange={([value]) => setTenure(value)}
                min={6}
                max={120}
                step={6}
                data-testid="slider-tenure"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>6 months</span>
                <span>10 years</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Maturity Amount</CardTitle>
              <CardDescription>Your RD will mature to</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-semibold tabular-nums" data-testid="text-maturity-amount">
                ₹{maturityAmount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </div>
              <div className="grid grid-cols-2 gap-4 mt-6">
                <div>
                  <div className="text-sm text-muted-foreground">Total Deposit</div>
                  <div className="text-xl font-semibold tabular-nums" data-testid="text-total-deposit">
                    ₹{totalDeposit.toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Interest Earned</div>
                  <div className="text-xl font-semibold tabular-nums text-chart-2" data-testid="text-interest-earned">
                    ₹{interestEarned.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                  </div>
                </div>
                <div className="col-span-2">
                  <div className="text-sm text-muted-foreground">Tenure</div>
                  <div className="text-xl font-semibold tabular-nums">
                    {tenure} months ({(tenure / 12).toFixed(1)} years)
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Monthly Deposit</span>
                <span className="font-medium tabular-nums">₹{monthlyDeposit.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Number of Deposits</span>
                <span className="font-medium tabular-nums">{tenure}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">ROI</span>
                <span className="font-medium tabular-nums text-chart-2">
                  {((interestEarned / totalDeposit) * 100).toFixed(2)}%
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
