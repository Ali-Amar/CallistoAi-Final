import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AgentProgressStep {
  name: string;
  status: 'running' | 'completed' | 'failed' | 'idle' | 'pending';
  stepName?: string;
  message?: string;
  updatedAt?: string;
}

interface InlineAgentProgressProps {
  steps: AgentProgressStep[];
  isStreaming?: boolean;
  className?: string;
}

export function InlineAgentProgress({ steps, isStreaming = false, className }: InlineAgentProgressProps) {
  const [visibleSteps, setVisibleSteps] = useState<AgentProgressStep[]>([]);

  useEffect(() => {
    if (isStreaming) {
      const runningSteps = steps.filter(s => s.status === 'running');
      if (runningSteps.length > 0) {
        setVisibleSteps(runningSteps);
      }
    } else {
      const recentSteps = steps.filter(s => s.status === 'completed' || s.status === 'failed').slice(-3);
      setVisibleSteps(recentSteps);
    }
  }, [steps, isStreaming]);

  if (visibleSteps.length === 0) {
    return null;
  }

  return (
    <div className={cn('space-y-2 my-3 pl-4 border-l-2 border-primary/30', className)}>
      {visibleSteps.map((step, idx) => (
        <div key={`${step.name}-${idx}`} className="flex items-start gap-2">
          <div className="mt-1">
            {step.status === 'running' && (
              <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />
            )}
            {step.status === 'completed' && (
              <CheckCircle2 className="h-4 w-4 text-green-500" />
            )}
            {step.status === 'failed' && (
              <AlertCircle className="h-4 w-4 text-red-500" />
            )}
            {step.status === 'pending' && (
              <Zap className="h-4 w-4 text-muted-foreground" />
            )}
          </div>
          <div className="text-sm">
            <p className="font-medium text-foreground">
              {step.name}
              {step.stepName && ` • ${step.stepName}`}
              {step.status === 'running' && <span className="text-muted-foreground ml-2">working...</span>}
            </p>
            {step.message && (
              <p className="text-xs text-muted-foreground mt-1">{step.message}</p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
