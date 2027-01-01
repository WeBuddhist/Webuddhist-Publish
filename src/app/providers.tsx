"use client";

import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ToastProvider } from "@/components/toast";
import { ApiError } from "@/lib/api";

function createClient() {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // The library would answer a wrong request in the same way again.
        retry: (failures, error) => failures < 1 && !(error instanceof ApiError && error.status < 500),
        // A form starts over when its record is read again, so this only happens after a change.
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
      },
    },
    mutationCache: new MutationCache({
      // After every change, the requests of the page are sent again, and the others when they are needed next.
      onSuccess: (_data, _variables, _result, { meta }) => {
        if (!meta?.readOnly) void client.invalidateQueries({ refetchType: meta?.leavesPage ? "none" : "active" });
      },
    }),
  });
  return client;
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(createClient);
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
}
