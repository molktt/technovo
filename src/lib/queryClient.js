import { QueryClient } from '@tanstack/react-query';

// Singleton QueryClient untuk aplikasi
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60000, // 1 menit
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export default queryClient;
