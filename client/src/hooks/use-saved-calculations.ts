import { useCallback, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CalculatorType } from "@shared/finance";
import type { SavedCalculationInput } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "./use-auth";

const GUEST_STORAGE_KEY = "fincalc_saved_scenarios_v2";

export interface SavedScenario {
  id: string;
  type: CalculatorType;
  name: string;
  inputs: Record<string, unknown>;
  summary: Record<string, string | number>;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  source: "guest" | "cloud";
}

function readGuestScenarios(): SavedScenario[] {
  try {
    const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeGuestScenarios(items: SavedScenario[]): void {
  try {
    window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function useSavedCalculations(filterType?: CalculatorType) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [guestItems, setGuestItems] = useState<SavedScenario[]>(() => readGuestScenarios());

  // Keep guest items synchronized across tabs/components
  useEffect(() => {
    const onSync = () => setGuestItems(readGuestScenarios());
    window.addEventListener("storage", onSync);
    window.addEventListener("fincalc:scenarios-updated", onSync);
    return () => {
      window.removeEventListener("storage", onSync);
      window.removeEventListener("fincalc:scenarios-updated", onSync);
    };
  }, []);

  const notifyGuestUpdate = () => {
    window.dispatchEvent(new Event("fincalc:scenarios-updated"));
  };

  const cloudQuery = useQuery<{ items: SavedScenario[] }>({
    queryKey: ["/api/calculations"],
    enabled: Boolean(user),
    queryFn: async () => {
      const res = await fetch("/api/calculations", { credentials: "include" });
      if (!res.ok) return { items: [] };
      const json = await res.json();
      return {
        items: (json.items ?? []).map((item: any) => ({
          ...item,
          source: "cloud" as const,
        })),
      };
    },
    staleTime: 30_000,
  });

  const createCloudMutation = useMutation({
    mutationFn: async (input: SavedCalculationInput) => {
      const res = await apiRequest("POST", "/api/calculations", input);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/calculations"] });
    },
  });

  const renameCloudMutation = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const res = await apiRequest("PATCH", `/api/calculations/${id}`, { name });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/calculations"] });
    },
  });

  const deleteCloudMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/calculations/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/calculations"] });
    },
  });

  const importCloudMutation = useMutation({
    mutationFn: async (items: SavedCalculationInput[]) => {
      await apiRequest("POST", "/api/calculations/bulk-import", { items });
    },
    onSuccess: () => {
      writeGuestScenarios([]);
      setGuestItems([]);
      notifyGuestUpdate();
      queryClient.invalidateQueries({ queryKey: ["/api/calculations"] });
    },
  });

  const allItems = user ? (cloudQuery.data?.items ?? []) : guestItems;
  const items = filterType ? allItems.filter((i) => i.type === filterType) : allItems;

  const saveScenario = useCallback(
    async (input: SavedCalculationInput) => {
      if (user) {
        await createCloudMutation.mutateAsync(input);
        return;
      }
      const now = new Date().toISOString();
      const newItem: SavedScenario = {
        id: `guest-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        type: input.type,
        name: input.name,
        inputs: input.inputs,
        summary: input.summary,
        notes: input.notes ?? null,
        createdAt: now,
        updatedAt: now,
        source: "guest",
      };
      const updated = [newItem, ...readGuestScenarios()].slice(0, 50);
      writeGuestScenarios(updated);
      setGuestItems(updated);
      notifyGuestUpdate();
    },
    [user, createCloudMutation],
  );

  const renameScenario = useCallback(
    async (id: string, name: string) => {
      if (user) {
        await renameCloudMutation.mutateAsync({ id, name });
        return;
      }
      const updated = readGuestScenarios().map((item) =>
        item.id === id ? { ...item, name, updatedAt: new Date().toISOString() } : item,
      );
      writeGuestScenarios(updated);
      setGuestItems(updated);
      notifyGuestUpdate();
    },
    [user, renameCloudMutation],
  );

  const deleteScenario = useCallback(
    async (id: string) => {
      if (user) {
        await deleteCloudMutation.mutateAsync(id);
        return;
      }
      const updated = readGuestScenarios().filter((item) => item.id !== id);
      writeGuestScenarios(updated);
      setGuestItems(updated);
      notifyGuestUpdate();
    },
    [user, deleteCloudMutation],
  );

  const importGuestToCloud = useCallback(async () => {
    if (!user) return;
    const local = readGuestScenarios();
    if (local.length === 0) return;
    await importCloudMutation.mutateAsync(
      local.map((item) => ({
        type: item.type,
        name: item.name,
        inputs: item.inputs,
        summary: item.summary,
        notes: item.notes ?? undefined,
      })),
    );
  }, [user, importCloudMutation]);

  return {
    items,
    allItems,
    guestCount: guestItems.length,
    isLoading: Boolean(user) && cloudQuery.isLoading,
    saveScenario,
    renameScenario,
    deleteScenario,
    importGuestToCloud,
    isCloud: Boolean(user),
  };
}
