import { useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { buildsAPI } from '../api/builds';
import type { BuildRequest, BuildResponse, BuildStatus } from '../types/api';
import { useToast } from './use-toast';

// Trigger a build
export const useTriggerBuild = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: BuildRequest) => buildsAPI.triggerBuild(request),
    onSuccess: (data: BuildResponse) => {
      if (data.status === 'queued') {
        toast({
          title: 'Build Queued',
          description: `Task ID: ${data.taskId}`,
        });
        // Invalidate metrics to refresh
        queryClient.invalidateQueries({ queryKey: ['metrics'] });
      } else {
        toast({
          title: 'Build Skipped',
          description: data.analysis.reason,
          variant: 'default',
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: 'Build Failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });
};

// Poll build status
export const useBuildStatus = (taskId: string | null, enabled = true) => {
  const queryStartTime = useRef(Date.now());
  
  return useQuery({
    queryKey: ['buildStatus', taskId],
    queryFn: () => buildsAPI.getBuildStatus(taskId!),
    enabled: enabled && !!taskId,
    refetchInterval: (query) => {
      const data = query.state.data;
      
      // Stop polling after 30 minutes to prevent infinite loops
      const maxPollTime = 30 * 60 * 1000; // 30 minutes
      const elapsed = Date.now() - queryStartTime.current;
      
      if (elapsed > maxPollTime) {
        console.warn('Build status polling timeout reached', { taskId, elapsed });
        return false;
      }
      
      // Stop polling if build is completed or failed
      if (data && (data.status === 'completed' || data.status === 'failed')) {
        return false;
      }
      
      return 5000; // Poll every 5 seconds
    },
    staleTime: 0, // Always fetch fresh data
    retry: 3, // Retry failed requests 3 times
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000), // Exponential backoff
    // Don't throw errors, return undefined instead
    throwOnError: false,
  });
};

// Batch build trigger
export const useTriggerBatchBuilds = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (builds: BuildRequest[]) => buildsAPI.triggerBatchBuilds(builds),
    onSuccess: (data: BuildResponse[]) => {
      const queued = data.filter(d => d.status === 'queued').length;
      const skipped = data.filter(d => d.status === 'skipped').length;
      
      toast({
        title: 'Batch Build Triggered',
        description: `${queued} queued, ${skipped} skipped`,
      });
      
      queryClient.invalidateQueries({ queryKey: ['metrics'] });
    },
    onError: (error: Error) => {
      toast({
        title: 'Batch Build Failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });
};
