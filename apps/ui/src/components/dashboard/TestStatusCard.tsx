import { useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Loader2, CheckCircle2, XCircle, Clock, FlaskConical } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

interface TestStatus {
  taskId: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  testType?: string;
  result?: 'PASS' | 'FAIL' | 'SKIPPED' | 'SUCCESS' | 'FAILURE';
  message?: string;
  timestamp: number;
  duration?: number;
  passed?: number;
  failed?: number;
  skipped?: number;
}

interface TestStatusCardProps {
  taskId: string | null;
  onComplete?: () => void;
}

const fetchTestStatus = async (taskId: string): Promise<TestStatus> => {
  const { data } = await axios.get(`${API_BASE_URL}/tests/${taskId}`);
  return data;
};

export const TestStatusCard = ({ taskId, onComplete }: TestStatusCardProps) => {
  const { data: status, isLoading, error } = useQuery({
    queryKey: ['testStatus', taskId],
    queryFn: () => fetchTestStatus(taskId!),
    enabled: !!taskId,
    refetchInterval: (query) => {
      const data = query.state.data;
      if (data && (data.status === 'completed' || data.status === 'failed')) {
        return false;
      }
      return 5000;
    },
    staleTime: 0,
  });

  useEffect(() => {
    if (status && (status.status === 'completed' || status.status === 'failed')) {
      onComplete?.();
    }
  }, [status, onComplete]);

  if (!taskId) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5" />
            Test Status
          </CardTitle>
          <CardDescription>No active test run</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-center h-32 text-muted-foreground">
          Trigger a test to see status updates
        </CardContent>
      </Card>
    );
  }

  if (isLoading && !status) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5" />
            Test Status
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
            Test Status
          </CardTitle>
          <CardDescription>Task ID: {taskId}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-md text-sm">
            <p className="font-medium mb-1">⏳ Waiting for Test to Start</p>
            <p className="text-muted-foreground">
              The test has been queued and will start shortly. The worker is processing your request.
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
            <FlaskConical className="h-5 w-5" />
            Test Status
          </CardTitle>
          <CardDescription>Task ID: {taskId}</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-center h-32 text-muted-foreground">
          <div className="text-center space-y-2">
            <Loader2 className="h-8 w-8 animate-spin mx-auto" />
            <p>Waiting for test to start...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const getStatusIcon = () => {
    switch (status.status) {
      case 'queued':
        return <Clock className="h-5 w-5 text-yellow-500" />;
      case 'running':
        return <Loader2 className="h-5 w-5 animate-spin text-blue-500" />;
      case 'completed':
        return status.result === 'SUCCESS' || status.result === 'PASS' ? (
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
      case 'running':
        return <Badge variant="default">Running</Badge>;
      case 'completed':
        return status.result === 'SUCCESS' || status.result === 'PASS' ? (
          <Badge variant="default" className="bg-green-500">Passed</Badge>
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
            Test Status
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
          {status.testType && (
            <div>
              <p className="text-muted-foreground">Test Type</p>
              <p className="font-medium capitalize">{status.testType}</p>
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

        {(status.passed !== undefined || status.failed !== undefined || status.skipped !== undefined) && (
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2 bg-green-500/10 rounded-md">
              <p className="text-xs text-muted-foreground">Passed</p>
              <p className="text-lg font-bold text-green-500">{status.passed || 0}</p>
            </div>
            <div className="p-2 bg-red-500/10 rounded-md">
              <p className="text-xs text-muted-foreground">Failed</p>
              <p className="text-lg font-bold text-red-500">{status.failed || 0}</p>
            </div>
            <div className="p-2 bg-yellow-500/10 rounded-md">
              <p className="text-xs text-muted-foreground">Skipped</p>
              <p className="text-lg font-bold text-yellow-500">{status.skipped || 0}</p>
            </div>
          </div>
        )}

        {status.message && (
          <div className="p-3 bg-muted rounded-md text-sm">
            <p className="text-muted-foreground mb-1">Message</p>
            <p>{status.message}</p>
          </div>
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
