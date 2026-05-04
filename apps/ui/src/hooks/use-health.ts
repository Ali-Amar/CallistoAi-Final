import { useQuery } from '@tanstack/react-query';
import { healthAPI } from '../api/health';

export const useHealth = () => {
  return useQuery({
    queryKey: ['health'],
    queryFn: () => healthAPI.checkHealth(),
    refetchInterval: 10000, // Check every 10 seconds
    staleTime: 5000,
  });
};
