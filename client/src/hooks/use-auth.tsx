import { createContext, useContext } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SafeUser } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";

interface AuthContextValue {
  user: SafeUser | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<SafeUser>;
  register: (username: string, password: string) => Promise<SafeUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<{ user: SafeUser | null }>({
    queryKey: ["/api/auth/me"],
    queryFn: async () => {
      const res = await fetch("/api/auth/me", { credentials: "include" });
      if (!res.ok) return { user: null };
      return res.json();
    },
    staleTime: 60_000,
    retry: false,
  });

  const loginMutation = useMutation({
    mutationFn: async (creds: { username: string; password: string }) => {
      const res = await apiRequest("POST", "/api/auth/login", creds);
      const json = (await res.json()) as { user: SafeUser };
      return json.user;
    },
    onSuccess: (user) => {
      queryClient.setQueryData(["/api/auth/me"], { user });
      queryClient.invalidateQueries({ queryKey: ["/api/calculations"] });
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (creds: { username: string; password: string }) => {
      const res = await apiRequest("POST", "/api/auth/register", creds);
      const json = (await res.json()) as { user: SafeUser };
      return json.user;
    },
    onSuccess: (user) => {
      queryClient.setQueryData(["/api/auth/me"], { user });
      queryClient.invalidateQueries({ queryKey: ["/api/calculations"] });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/auth/logout");
    },
    onSuccess: () => {
      queryClient.setQueryData(["/api/auth/me"], { user: null });
      queryClient.invalidateQueries({ queryKey: ["/api/calculations"] });
    },
  });

  return (
    <AuthContext.Provider
      value={{
        user: data?.user ?? null,
        isLoading,
        login: (username, password) => loginMutation.mutateAsync({ username, password }),
        register: (username, password) => registerMutation.mutateAsync({ username, password }),
        logout: () => logoutMutation.mutateAsync(),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
