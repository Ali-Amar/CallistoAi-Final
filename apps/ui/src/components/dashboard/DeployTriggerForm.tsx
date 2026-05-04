import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Loader2, Upload } from 'lucide-react';
import { useToast } from '../../hooks/use-toast';
import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

const deploySchema = z.object({
  serviceName: z.string().min(1, 'Service name is required'),
  version: z.string().min(1, 'Version is required'),
  environment: z.enum(['development', 'staging', 'production']),
  platform: z.enum(['kubernetes', 'docker', 'cloud-run', 'app-engine', 'ec2', 'lambda']),
  region: z.string().optional(),
  replicas: z.string().optional(),
});

type DeployFormData = z.infer<typeof deploySchema>;

export interface DeployRequest {
  serviceName: string;
  version: string;
  environment: 'development' | 'staging' | 'production';
  platform: 'kubernetes' | 'docker' | 'cloud-run' | 'app-engine' | 'ec2' | 'lambda';
  region?: string;
  replicas?: number;
  parameters?: Record<string, string>;
}

export interface DeployResponse {
  status: 'queued' | 'skipped' | 'pending_approval';
  taskId?: string;
  serviceName: string;
  version: string;
  environment: string;
  platform: string;
  estimatedDuration?: number;
  reason?: string;
  messages?: string[];
}

interface DeployTriggerFormProps {
  onDeployTriggered?: (taskId: string) => void;
}

export const DeployTriggerForm = ({ onDeployTriggered }: DeployTriggerFormProps) => {
  const { toast } = useToast();
  const [isPending, setIsPending] = useState(false);
  const [lastTaskId, setLastTaskId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
  } = useForm<DeployFormData>({
    resolver: zodResolver(deploySchema),
    defaultValues: {
      serviceName: 'sample-service',
      version: 'latest',
      environment: 'development',
      platform: 'kubernetes',
      region: '',
      replicas: '1',
    },
  });

  const environment = watch('environment');
  const platform = watch('platform');

  const onSubmit = async (data: DeployFormData) => {
    setIsPending(true);
    try {
      const request: DeployRequest = {
        serviceName: data.serviceName,
        version: data.version,
        environment: data.environment,
        platform: data.platform,
      };

      if (data.region) {
        request.region = data.region;
      }
      if (data.replicas) {
        request.replicas = parseInt(data.replicas);
      }

      const response = await axios.post<DeployResponse>(`${API_BASE_URL}/deploys`, request);
      
      if (response.data.status === 'queued' && response.data.taskId) {
        setLastTaskId(response.data.taskId);
        onDeployTriggered?.(response.data.taskId);
        toast({
          title: 'Deployment Queued',
          description: `Task ID: ${response.data.taskId}`,
        });
      } else if (response.data.status === 'pending_approval') {
        toast({
          title: 'Pending Approval',
          description: 'Production deployments require approval',
          variant: 'default',
        });
      } else {
        toast({
          title: 'Deployment Skipped',
          description: response.data.reason || 'Deployment not required',
          variant: 'default',
        });
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to trigger deployment';
      toast({
        title: 'Deployment Failed',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Upload className="h-5 w-5" />
          Trigger Deployment
        </CardTitle>
        <CardDescription>
          Deploy services with AI-powered orchestration
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="serviceName">Service Name</Label>
              <Input
                id="serviceName"
                {...register('serviceName')}
                placeholder="sample-service"
              />
              {errors.serviceName && (
                <p className="text-sm text-red-500">{errors.serviceName.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="version">Version / Tag</Label>
              <Input
                id="version"
                {...register('version')}
                placeholder="latest, v1.0.0, etc."
              />
              {errors.version && (
                <p className="text-sm text-red-500">{errors.version.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="environment">Environment</Label>
              <Select
                value={environment}
                onValueChange={(value) =>
                  setValue('environment', value as 'development' | 'staging' | 'production')
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="development">Development</SelectItem>
                  <SelectItem value="staging">Staging</SelectItem>
                  <SelectItem value="production">Production</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="platform">Platform</Label>
              <Select
                value={platform}
                onValueChange={(value) =>
                  setValue('platform', value as DeployFormData['platform'])
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="kubernetes">Kubernetes</SelectItem>
                  <SelectItem value="docker">Docker</SelectItem>
                  <SelectItem value="cloud-run">Cloud Run</SelectItem>
                  <SelectItem value="app-engine">App Engine</SelectItem>
                  <SelectItem value="ec2">AWS EC2</SelectItem>
                  <SelectItem value="lambda">AWS Lambda</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="region">Region (optional)</Label>
              <Input
                id="region"
                {...register('region')}
                placeholder="us-central1, us-east-1, etc."
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="replicas">Replicas (optional)</Label>
              <Input
                id="replicas"
                {...register('replicas')}
                placeholder="1"
                type="number"
                min="1"
              />
            </div>
          </div>

          {environment === 'production' && (
            <div className="p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-md text-sm">
              <p className="font-medium text-yellow-700">⚠️ Production Deployment</p>
              <p className="text-muted-foreground mt-1">
                This deployment targets production. It may require additional approval.
              </p>
            </div>
          )}

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Triggering Deployment...
              </>
            ) : (
              <>
                <Upload className="mr-2 h-4 w-4" />
                Trigger Deployment
              </>
            )}
          </Button>

          {lastTaskId && (
            <p className="text-sm text-muted-foreground text-center">
              Last Task ID: <code className="text-xs bg-muted px-1 py-0.5 rounded">{lastTaskId}</code>
            </p>
          )}
        </form>
      </CardContent>
    </Card>
  );
};
