import RDCalculator from '../../pages/rd-calculator';
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "../../lib/queryClient";

export default function RDCalculatorExample() {
  return (
    <QueryClientProvider client={queryClient}>
      <div className="p-8 max-w-7xl mx-auto">
        <RDCalculator />
      </div>
    </QueryClientProvider>
  );
}
