import EMICalculator from '../../pages/emi-calculator';
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "../../lib/queryClient";

export default function EMICalculatorExample() {
  return (
    <QueryClientProvider client={queryClient}>
      <div className="p-8 max-w-7xl mx-auto">
        <EMICalculator />
      </div>
    </QueryClientProvider>
  );
}
