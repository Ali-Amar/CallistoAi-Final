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
import { useTriggerBuild } from '../../hooks/use-builds';
import { Loader2, Rocket } from 'lucide-react';
import type { BuildRequest } from '../../types/api';

const buildSchema = z.object({
  serviceName: z.string().min(1, 'Service name is required'),
  commitHash: z.string().min(7, 'Commit hash must be at least 7 characters'),
  environment: z.enum(['development', 'staging', 'production']),
  skipTests: z.string().optional(),
  dockerTag: z.string().optional(),
});

type BuildFormData = z.infer<typeof buildSchema>;

interface BuildTriggerFormProps {
  onBuildTriggered?: (taskId: string) => void;
}

export const BuildTriggerForm = ({ onBuildTriggered }: BuildTriggerFormProps) => {
  const { mutate: triggerBuild, isPending } = useTriggerBuild();
  const [lastTaskId, setLastTaskId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
  } = useForm<BuildFormData>({
    resolver: zodResolver(buildSchema),
    defaultValues: {
      serviceName: 'sample-service',
      commitHash: '',
      environment: 'development',
      skipTests: '',
      dockerTag: '',
    },
  });

  const environment = watch('environment');

  const onSubmit = (data: BuildFormData) => {
    const request: BuildRequest = {
      serviceName: data.serviceName,
      commitHash: data.commitHash,
      environment: data.environment,
      parameters: {},
    };

    if (data.skipTests) {
      request.parameters!.SKIP_TESTS = data.skipTests;
    }
    if (data.dockerTag) {
      request.parameters!.DOCKER_TAG = data.dockerTag;
    }

    triggerBuild(request, {
      onSuccess: (response) => {
        setLastTaskId(response.taskId);
        onBuildTriggered?.(response.taskId);
      },
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Rocket className="h-5 w-5" />
          Trigger Build
        </CardTitle>
        <CardDescription>
          Deploy sample-service with AI-powered orchestration
        </CardDescription>
      </CardHeader>clear
      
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
              <Label htmlFor="commitHash">Commit Hash</Label>
              <Input
                id="commitHash"
                {...register('commitHash')}
                placeholder="abc1234 or HEAD"
              />
              {errors.commitHash && (
                <p className="text-sm text-red-500">{errors.commitHash.message}</p>
              )}
            </div>
          </div>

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

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="skipTests">Skip Tests (true/false)</Label>
              <Input
                id="skipTests"
                {...register('skipTests')}
                placeholder="false"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="dockerTag">Docker Tag</Label>
              <Input
                id="dockerTag"
                {...register('dockerTag')}
                placeholder="latest"
              />
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Triggering Build...
              </>
            ) : (
              <>
                <Rocket className="mr-2 h-4 w-4" />
                Trigger Build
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
