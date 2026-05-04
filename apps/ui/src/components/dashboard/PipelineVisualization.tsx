import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { CheckCircle2, Circle, Loader2 } from 'lucide-react';

interface PipelineStage {
  name: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  description: string;
}

interface PipelineVisualizationProps {
  buildStatus?: 'queued' | 'started' | 'completed' | 'failed';
}

export const PipelineVisualization = ({ buildStatus }: PipelineVisualizationProps) => {
  // Define the CallistoAI pipeline stages
  const stages: PipelineStage[] = [
    {
      name: 'Queue',
      status: buildStatus ? (buildStatus === 'queued' ? 'running' : 'completed') : 'pending',
      description: 'AI analyzes build request and queues task',
    },
    {
      name: 'Kafka Consumer',
      status: buildStatus && buildStatus !== 'queued' ? 'completed' : buildStatus === 'queued' ? 'running' : 'pending',
      description: 'Worker consumes build task from Kafka',
    },
    {
      name: 'Job Creation',
      status: buildStatus === 'started' || buildStatus === 'completed' ? 'completed' : buildStatus === 'failed' ? 'failed' : 'pending',
      description: 'Auto-create Jenkins job if not exists',
    },
    {
      name: 'Build Execution',
      status: buildStatus === 'started' ? 'running' : buildStatus === 'completed' ? 'completed' : buildStatus === 'failed' ? 'failed' : 'pending',
      description: 'Jenkins executes build pipeline',
    },
    {
      name: 'Docker Build',
      status: buildStatus === 'started' ? 'running' : buildStatus === 'completed' ? 'completed' : buildStatus === 'failed' ? 'failed' : 'pending',
      description: 'Build and push Docker image',
    },
    {
      name: 'Event Publishing',
      status: buildStatus === 'completed' || buildStatus === 'failed' ? 'completed' : 'pending',
      description: 'Publish build event to Kafka',
    },
  ];

  const getStageIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className="h-5 w-5 text-green-500" />;
      case 'running':
        return <Loader2 className="h-5 w-5 animate-spin text-blue-500" />;
      case 'failed':
        return <Circle className="h-5 w-5 text-red-500" />;
      default:
        return <Circle className="h-5 w-5 text-muted-foreground" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge variant="default" className="bg-green-500 text-xs">Done</Badge>;
      case 'running':
        return <Badge variant="default" className="text-xs">Running</Badge>;
      case 'failed':
        return <Badge variant="destructive" className="text-xs">Failed</Badge>;
      default:
        return <Badge variant="secondary" className="text-xs">Pending</Badge>;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pipeline Stages</CardTitle>
        <CardDescription>
          CallistoAI build orchestration flow
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {stages.map((stage, index) => (
            <div key={stage.name} className="flex items-start gap-3">
              <div className="flex flex-col items-center">
                {getStageIcon(stage.status)}
                {index < stages.length - 1 && (
                  <div
                    className={`w-0.5 h-12 mt-2 ${
                      stage.status === 'completed'
                        ? 'bg-green-500'
                        : stage.status === 'running'
                        ? 'bg-blue-500'
                        : 'bg-muted'
                    }`}
                  />
                )}
              </div>
              <div className="flex-1 pb-4">
                <div className="flex items-center justify-between mb-1">
                  <h4 className="font-medium">{stage.name}</h4>
                  {getStatusBadge(stage.status)}
                </div>
                <p className="text-sm text-muted-foreground">{stage.description}</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
