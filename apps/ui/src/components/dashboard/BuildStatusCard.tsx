import { useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { useBuildStatus } from '../../hooks/use-builds';
import { Loader2, CheckCircle2, XCircle, Clock, ExternalLink } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface BuildStatusCardProps {
  taskId: string | null;
  onComplete?: () => void;
}

export const BuildStatusCard = ({ taskId, onComplete }: BuildStatusCardProps) => {
  const { data: status, isLoading, error } = useBuildStatus(taskId);

  useEffect(() => {
    if (status && (status.status === 'completed' || status.status === 'failed')) {
      onComplete?.();
    }
  }, [status, onComplete]);

  if (!taskId) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Build Status</CardTitle>
          <CardDescription>No active build</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-center h-32 text-muted-foreground">
          Trigger a build to see status updates
        </CardContent>
      </Card>
    );
  }

  if (isLoading && !status) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Build Status</CardTitle>
          <CardDescription>Loading...</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-center h-32">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-yellow-500" />
            Build Status
          </CardTitle>
          <CardDescription>Task ID: {taskId}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-md text-sm">
            <p className="font-medium mb-1">⏳ Waiting for Build to Start</p>
            <p className="text-muted-foreground">
              The build has been queued and will start shortly. The worker is processing your request.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Polling for updates...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!status) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Build Status</CardTitle>
          <CardDescription>Task ID: {taskId}</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-center h-32 text-muted-foreground">
          <div className="text-center space-y-2">
            <Loader2 className="h-8 w-8 animate-spin mx-auto" />
            <p>Waiting for build to start...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const getStatusIcon = () => {
    switch (status.status) {
      case 'queued':
        return <Clock className="h-5 w-5 text-yellow-500" />;
      case 'started':
        return <Loader2 className="h-5 w-5 animate-spin text-blue-500" />;
      case 'completed':
        return status.result === 'SUCCESS' ? (
          <CheckCircle2 className="h-5 w-5 text-green-500" />
        ) : (
          <XCircle className="h-5 w-5 text-red-500" />
        );
      case 'failed':
        return <XCircle className="h-5 w-5 text-red-500" />;
      default:
        return null;
    }
  };

  const getStatusBadge = () => {
    switch (status.status) {
      case 'queued':
        return <Badge variant="secondary">Queued</Badge>;
      case 'started':
        return <Badge variant="default">In Progress</Badge>;
      case 'completed':
        return status.result === 'SUCCESS' ? (
          <Badge variant="default" className="bg-green-500">Success</Badge>
        ) : (
          <Badge variant="destructive">Failed</Badge>
        );
      case 'failed':
        return <Badge variant="destructive">Failed</Badge>;
      default:
        return null;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            {getStatusIcon()}
            Build Status
          </span>
          {getStatusBadge()}
        </CardTitle>
        <CardDescription>Task ID: {taskId}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground">Status</p>
            <p className="font-medium capitalize">{status.status}</p>
          </div>
          {status.buildNumber && (
            <div>
              <p className="text-muted-foreground">Build Number</p>
              <p className="font-medium">#{status.buildNumber}</p>
            </div>
          )}
          {status.result && (
            <div>
              <p className="text-muted-foreground">Result</p>
              <p className="font-medium">{status.result}</p>
            </div>
          )}
          <div>
            <p className="text-muted-foreground">Updated</p>
            <p className="font-medium">
              {formatDistanceToNow(new Date(status.timestamp), { addSuffix: true })}
            </p>
          </div>
        </div>

        {status.message && (
          <div className="p-3 bg-muted rounded-md text-sm">
            <p className="text-muted-foreground mb-1">Message</p>
            <p>{status.message}</p>
          </div>
        )}

        {status.buildNumber && (
          <Button
            variant="outline"
            className="w-full"
            onClick={() => window.open(`http://localhost:8080/job/sample-service/${status.buildNumber}/`, '_blank')}
          >
            <ExternalLink className="mr-2 h-4 w-4" />
            View in Jenkins
          </Button>
        )}
      </CardContent>
    </Card>
  );
};
