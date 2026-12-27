import { useEffect, useState } from "react";
import { Switch, Route, useLocation } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { AppSidebar } from "@/components/app-sidebar";
import { ErrorBoundary } from "@/components/error-boundary";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { SavedScenariosDrawer } from "@/components/calculator/SavedScenariosDrawer";
import { AuthDialog } from "@/components/calculator/AuthDialog";
import { Button } from "@/components/ui/button";
import { LogOut, User } from "lucide-react";
import Dashboard from "@/pages/dashboard";
import EMICalculator from "@/pages/emi-calculator";
import SIPCalculator from "@/pages/sip-calculator";
import LumpsumCalculator from "@/pages/lumpsum-calculator";
import FDCalculator from "@/pages/fd-calculator";
import RDCalculator from "@/pages/rd-calculator";
import RetirementCalculator from "@/pages/retirement-calculator";
import SWPCalculator from "@/pages/swp-calculator";
import PrepayVsSipCalculator from "@/pages/prepay-vs-sip-calculator";
import PpfSsyCalculator from "@/pages/ppf-ssy-calculator";
import EPFCalculator from "@/pages/epf-calculator";
import TaxCalculator from "@/pages/tax-calculator";
import GoalsDashboard from "@/pages/goals-dashboard";
import CagrXirrCalculator from "@/pages/cagr-xirr-calculator";
import RentVsBuyCalculator from "@/pages/rent-vs-buy-calculator";
import NotFound from "@/pages/not-found";

const ROUTE_TITLES: Record<string, string> = {
  "/": "FinCalc — Smart Financial Calculators for India",
  "/goals": "Goals & Net Worth Overview | FinCalc",
  "/emi": "EMI Calculator & Prepayment Simulator | FinCalc",
  "/prepay-vs-sip": "Home Loan Prepayment vs SIP | FinCalc",
  "/rent-vs-buy": "Rent vs Buy Home Calculator | FinCalc",
  "/sip": "SIP & Step-Up SIP Calculator | FinCalc",
  "/lumpsum": "Lumpsum vs SIP Calculator | FinCalc",
  "/swp": "SWP (Systematic Withdrawal Plan) Calculator | FinCalc",
  "/cagr-xirr": "CAGR & XIRR Calculator | FinCalc",
  "/fd": "Fixed Deposit (FD) Calculator & TDS Checker | FinCalc",
  "/rd": "Recurring Deposit (RD) Calculator | FinCalc",
  "/ppf-ssy": "PPF & Sukanya Samriddhi (SSY) Calculator | FinCalc",
  "/epf": "EPF Calculator | FinCalc",
  "/tax": "Income Tax Comparator (FY 2026-27) | FinCalc",
  "/retirement": "Retirement Corpus & Drawdown Planner | FinCalc",
};

function Router() {
  const [location] = useLocation();

  useEffect(() => {
    document.title = ROUTE_TITLES[location] ?? "FinCalc — Financial Tools";
  }, [location]);

  return (
    <ErrorBoundary resetKey={location}>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/goals" component={GoalsDashboard} />
        <Route path="/emi" component={EMICalculator} />
        <Route path="/prepay-vs-sip" component={PrepayVsSipCalculator} />
        <Route path="/rent-vs-buy" component={RentVsBuyCalculator} />
        <Route path="/sip" component={SIPCalculator} />
        <Route path="/lumpsum" component={LumpsumCalculator} />
        <Route path="/swp" component={SWPCalculator} />
        <Route path="/cagr-xirr" component={CagrXirrCalculator} />
        <Route path="/fd" component={FDCalculator} />
        <Route path="/rd" component={RDCalculator} />
        <Route path="/ppf-ssy" component={PpfSsyCalculator} />
        <Route path="/epf" component={EPFCalculator} />
        <Route path="/tax" component={TaxCalculator} />
        <Route path="/retirement" component={RetirementCalculator} />
        <Route component={NotFound} />
      </Switch>
    </ErrorBoundary>
  );
}

function HeaderActions() {
  const { user, logout } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);

  return (
    <div className="flex items-center gap-2">
      <SavedScenariosDrawer />
      {user ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void logout()}
          className="gap-1.5"
          title={`Signed in as ${user.username} — click to sign out`}
        >
          <User className="h-4 w-4" />
          <span className="hidden sm:inline max-w-[100px] truncate">{user.username}</span>
          <LogOut className="h-3.5 w-3.5 text-muted-foreground" />
        </Button>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setAuthOpen(true)}
          className="gap-1.5"
          data-testid="button-sign-in"
        >
          <User className="h-4 w-4" />
          <span className="hidden sm:inline">Sign In</span>
        </Button>
      )}
      <ThemeToggle />
      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} />
    </div>
  );
}

function App() {
  const style = {
    "--sidebar-width": "16rem",
  };

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <TooltipProvider>
            <SidebarProvider style={style as React.CSSProperties}>
              <div className="flex h-screen w-full">
                <AppSidebar />
                <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
                  <header className="flex items-center justify-between gap-4 px-4 py-3 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
                    <SidebarTrigger data-testid="button-sidebar-toggle" />
                    <HeaderActions />
                  </header>
                  <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
                    <div className="max-w-7xl mx-auto">
                      <Router />
                    </div>
                  </main>
                </div>
              </div>
            </SidebarProvider>
            <Toaster />
          </TooltipProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
