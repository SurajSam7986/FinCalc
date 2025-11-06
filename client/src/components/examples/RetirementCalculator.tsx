import RetirementCalculator from '../../pages/retirement-calculator';
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "../../lib/queryClient";

export default function RetirementCalculatorExample() {
  return (
    <QueryClientProvider client={queryClient}>
      <div className="p-8 max-w-7xl mx-auto">
        <RetirementCalculator />
      </div>
    </QueryClientProvider>
  );
}
