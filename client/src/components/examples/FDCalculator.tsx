import FDCalculator from '../../pages/fd-calculator';
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "../../lib/queryClient";

export default function FDCalculatorExample() {
  return (
    <QueryClientProvider client={queryClient}>
      <div className="p-8 max-w-7xl mx-auto">
        <FDCalculator />
      </div>
    </QueryClientProvider>
  );
}
