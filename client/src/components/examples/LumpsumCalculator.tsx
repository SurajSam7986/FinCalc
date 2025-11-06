import LumpsumCalculator from '../../pages/lumpsum-calculator';
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "../../lib/queryClient";

export default function LumpsumCalculatorExample() {
  return (
    <QueryClientProvider client={queryClient}>
      <div className="p-8 max-w-7xl mx-auto">
        <LumpsumCalculator />
      </div>
    </QueryClientProvider>
  );
}
