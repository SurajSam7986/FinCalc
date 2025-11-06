import SIPCalculator from '../../pages/sip-calculator';
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "../../lib/queryClient";

export default function SIPCalculatorExample() {
  return (
    <QueryClientProvider client={queryClient}>
      <div className="p-8 max-w-7xl mx-auto">
        <SIPCalculator />
      </div>
    </QueryClientProvider>
  );
}
