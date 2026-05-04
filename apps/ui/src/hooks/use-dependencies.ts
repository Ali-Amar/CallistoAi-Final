import { useQuery } from '@tanstack/react-query';
import { dependenciesAPI } from '@/api/dependencies';

/**
 * Hook to fetch all dependencies
 */
export const useDependencies = () => {
  return useQuery({
    queryKey: ['dependencies'],
    queryFn: () => dependenciesAPI.getAllDependencies(),
    staleTime: 30000, // Consider data fresh for 30 seconds
    refetchInterval: 60000, // Refetch every minute
  });
};

/**
 * Hook to fetch service details
 */
export const useServiceDetails = (serviceName: string | null) => {
  return useQuery({
    queryKey: ['serviceDetails', serviceName],
    queryFn: () => dependenciesAPI.getServiceDetails(serviceName!),
    enabled: !!serviceName,
    staleTime: 30000,
  });
};

/**
 * Hook to fetch impact analysis
 */
export const useImpactAnalysis = (serviceName: string | null) => {
  return useQuery({
    queryKey: ['impactAnalysis', serviceName],
    queryFn: () => dependenciesAPI.getImpactAnalysis(serviceName!),
    enabled: !!serviceName,
    staleTime: 30000,
  });
};

/**
 * Hook to find circular dependencies
 */
export const useCircularDependencies = () => {
  return useQuery({
    queryKey: ['circularDependencies'],
    queryFn: async () => {
      try {
        return await dependenciesAPI.findCircularDependencies();
      } catch (error) {
        // Return default empty result on error
        return { cycles: [], count: 0 };
      }
    },
    staleTime: 60000, // Consider data fresh for 1 minute
    placeholderData: { cycles: [], count: 0 }, // Default value while loading
  });
};

/**
 * Hook to fetch service instructions
 */
export const useServiceInstructions = (serviceName: string | null) => {
  return useQuery({
    queryKey: ['serviceInstructions', serviceName],
    queryFn: () => dependenciesAPI.getInstructions(serviceName!),
    enabled: !!serviceName,
    staleTime: 30000,
  });
};
