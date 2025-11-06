import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { IndianRupee, Calendar, Percent } from "lucide-react";

export default function FDCalculator() {
  const [depositAmount, setDepositAmount] = useState(100000);
  const [interestRate, setInterestRate] = useState(7);
  const [tenure, setTenure] = useState(12);
  const [compoundingFrequency, setCompoundingFrequency] = useState<"quarterly" | "monthly">("quarterly");

  const calculateMaturityAmount = () => {
    const principal = depositAmount;
    const rate = interestRate / 100;
    const time = tenure / 12;
    const n = compoundingFrequency === "quarterly" ? 4 : 12;
    
    const maturityAmount = principal * Math.pow(1 + rate / n, n * time);
    return maturityAmount;
  };

  const maturityAmount = calculateMaturityAmount();
  const interestEarned = maturityAmount - depositAmount;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">Fixed Deposit Calculator</h1>
        <p className="text-muted-foreground mt-1">Calculate your FD maturity amount and interest earnings</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Deposit Details</CardTitle>
            <CardDescription>Enter your FD information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="deposit-amount">Deposit Amount</Label>
                <div className="flex items-center gap-2">
                  <IndianRupee className="h-4 w-4 text-muted-foreground" />
                  <Input
                    id="deposit-amount"
                    type="number"
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(Number(e.target.value) || 0)}
                    className="w-32 text-right tabular-nums"
                    data-testid="input-deposit-amount"
                  />
                </div>
              </div>
              <Slider
                value={[depositAmount]}
                onValueChange={([value]) => setDepositAmount(value)}
                min={10000}
                max={10000000}
                step={10000}
                data-testid="slider-deposit-amount"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>₹10K</span>
                <span>₹1Cr</span>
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
                min={3}
                max={120}
                step={3}
                data-testid="slider-tenure"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>3 months</span>
                <span>10 years</span>
              </div>
            </div>

            <div className="space-y-3">
              <Label htmlFor="compounding">Compounding Frequency</Label>
              <Select
                value={compoundingFrequency}
                onValueChange={(value) => setCompoundingFrequency(value as "quarterly" | "monthly")}
              >
                <SelectTrigger id="compounding" data-testid="select-compounding">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="quarterly">Quarterly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Maturity Amount</CardTitle>
              <CardDescription>Your FD will mature to</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-semibold tabular-nums" data-testid="text-maturity-amount">
                ₹{maturityAmount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </div>
              <div className="grid grid-cols-2 gap-4 mt-6">
                <div>
                  <div className="text-sm text-muted-foreground">Principal Amount</div>
                  <div className="text-xl font-semibold tabular-nums" data-testid="text-principal">
                    ₹{depositAmount.toLocaleString('en-IN')}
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
                <span className="text-muted-foreground">Compounding</span>
                <span className="font-medium capitalize">{compoundingFrequency}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Effective Rate</span>
                <span className="font-medium tabular-nums">{interestRate}% p.a.</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">ROI</span>
                <span className="font-medium tabular-nums text-chart-2">
                  {((interestEarned / depositAmount) * 100).toFixed(2)}%
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
