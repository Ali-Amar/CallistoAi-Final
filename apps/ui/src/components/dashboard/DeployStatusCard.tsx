import { useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Loader2, CheckCircle2, XCircle, Clock, Upload, ExternalLink, AlertTriangle } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

interface DeployStatus {
  taskId: string;
  status: 'queued' | 'pending_approval' | 'deploying' | 'completed' | 'failed' | 'rolled_back';
  serviceName?: string;
  version?: string;
  environment?: string;
  platform?: string;
  result?: 'SUCCESS' | 'FAILURE' | 'ROLLED_BACK';
  message?: string;
  timestamp: number;
  duration?: number;
  deploymentUrl?: string;
}

interface DeployStatusCardProps {
  taskId: string | null;
  onComplete?: () => void;
}

const fetchDeployStatus = async (taskId: string): Promise<DeployStatus> => {
  const { data } = await axios.get(`${API_BASE_URL}/deploys/${taskId}`);
  return data;
};

export const DeployStatusCard = ({ taskId, onComplete }: DeployStatusCardProps) => {
  const { data: status, isLoading, error } = useQuery({
    queryKey: ['deployStatus', taskId],
    queryFn: () => fetchDeployStatus(taskId!),
    enabled: !!taskId,
    refetchInterval: (query) => {
      const data = query.state.data;
      if (data && (data.status === 'completed' || data.status === 'failed' || data.status === 'rolled_back')) {
        return false;
      }
      return 5000;
    },
    staleTime: 0,
  });

  useEffect(() => {
    if (status && (status.status === 'completed' || status.status === 'failed' || status.status === 'rolled_back')) {
      onComplete?.();
    }
  }, [status, onComplete]);

  if (!taskId) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Deploy Status
          </CardTitle>
          <CardDescription>No active deployment</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-center h-32 text-muted-foreground">
          Trigger a deployment to see status updates
        </CardContent>
      </Card>
    );
  }

  if (isLoading && !status) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Deploy Status
          </CardTitle>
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
            Deploy Status
          </CardTitle>
          <CardDescription>Task ID: {taskId}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-md text-sm">
            <p className="font-medium mb-1">⏳ Waiting for Deployment to Start</p>
            <p className="text-muted-foreground">
              The deployment has been queued and will start shortly.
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
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Deploy Status
          </CardTitle>
          <CardDescription>Task ID: {taskId}</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-center h-32 text-muted-foreground">
          <div className="text-center space-y-2">
            <Loader2 className="h-8 w-8 animate-spin mx-auto" />
            <p>Waiting for deployment to start...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const getStatusIcon = () => {
    switch (status.status) {
      case 'queued':
        return <Clock className="h-5 w-5 text-yellow-500" />;
      case 'pending_approval':
        return <AlertTriangle className="h-5 w-5 text-orange-500" />;
      case 'deploying':
        return <Loader2 className="h-5 w-5 animate-spin text-blue-500" />;
      case 'completed':
        return status.result === 'SUCCESS' ? (
          <CheckCircle2 className="h-5 w-5 text-green-500" />
        ) : (
          <XCircle className="h-5 w-5 text-red-500" />
        );
      case 'failed':
        return <XCircle className="h-5 w-5 text-red-500" />;
      case 'rolled_back':
        return <AlertTriangle className="h-5 w-5 text-orange-500" />;
      default:
        return null;
    }
  };

  const getStatusBadge = () => {
    switch (status.status) {
      case 'queued':
        return <Badge variant="secondary">Queued</Badge>;
      case 'pending_approval':
        return <Badge variant="outline" className="border-orange-500 text-orange-500">Pending Approval</Badge>;
      case 'deploying':
        return <Badge variant="default">Deploying</Badge>;
      case 'completed':
        return status.result === 'SUCCESS' ? (
          <Badge variant="default" className="bg-green-500">Deployed</Badge>
        ) : (
          <Badge variant="destructive">Failed</Badge>
        );
      case 'failed':
        return <Badge variant="destructive">Failed</Badge>;
      case 'rolled_back':
        return <Badge variant="outline" className="border-orange-500 text-orange-500">Rolled Back</Badge>;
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
            Deploy Status
          </span>
          {getStatusBadge()}
        </CardTitle>
        <CardDescription>Task ID: {taskId}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground">Status</p>
            <p className="font-medium capitalize">{status.status.replace('_', ' ')}</p>
          </div>
          {status.serviceName && (
            <div>
              <p className="text-muted-foreground">Service</p>
              <p className="font-medium">{status.serviceName}</p>
            </div>
          )}
          {status.version && (
            <div>
              <p className="text-muted-foreground">Version</p>
              <p className="font-medium">{status.version}</p>
            </div>
          )}
          {status.environment && (
            <div>
              <p className="text-muted-foreground">Environment</p>
              <p className="font-medium capitalize">{status.environment}</p>
            </div>
          )}
          {status.platform && (
            <div>
              <p className="text-muted-foreground">Platform</p>
              <p className="font-medium capitalize">{status.platform}</p>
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

        {status.status === 'pending_approval' && (
          <div className="flex gap-2">
            <Button variant="default" className="flex-1 bg-green-600 hover:bg-green-700">
              Approve
            </Button>
            <Button variant="destructive" className="flex-1">
              Reject
            </Button>
          </div>
        )}

        {status.deploymentUrl && (
          <Button
            variant="outline"
            className="w-full"
            onClick={() => window.open(status.deploymentUrl, '_blank')}
          >
            <ExternalLink className="mr-2 h-4 w-4" />
            View Deployment
          </Button>
        )}

        {status.duration && (
          <div className="text-center text-sm text-muted-foreground">
            Duration: {(status.duration / 1000).toFixed(2)}s
          </div>
        )}
      </CardContent>
    </Card>
  );
};
