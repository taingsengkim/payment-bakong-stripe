import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // Repeat only network and server failures. A 4xx answer will not change.
      retry: (failures, error) => failures < 1 && !(error.status < 500),
    },
  },
});
