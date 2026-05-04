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
import { Loader2, FlaskConical } from 'lucide-react';
import { useToast } from '../../hooks/use-toast';
import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

const testSchema = z.object({
  serviceName: z.string().min(1, 'Service name is required'),
  testType: z.enum(['unit', 'integration', 'e2e', 'performance', 'security']),
  environment: z.enum(['development', 'staging', 'production']),
  commitHash: z.string().optional(),
  testSuite: z.string().optional(),
});

type TestFormData = z.infer<typeof testSchema>;

export interface TestRequest {
  serviceName: string;
  testType: 'unit' | 'integration' | 'e2e' | 'performance' | 'security';
  environment: 'development' | 'staging' | 'production';
  commitHash?: string;
  testSuite?: string;
  parameters?: Record<string, string>;
}

export interface TestResponse {
  status: 'queued' | 'skipped';
  taskId?: string;
  serviceName: string;
  testType: string;
  environment: string;
  priority?: string;
  riskLevel?: string;
  estimatedDuration?: number;
  reason?: string;
  messages?: string[];
}

interface TestTriggerFormProps {
  onTestTriggered?: (taskId: string) => void;
}

export const TestTriggerForm = ({ onTestTriggered }: TestTriggerFormProps) => {
  const { toast } = useToast();
  const [isPending, setIsPending] = useState(false);
  const [lastTaskId, setLastTaskId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
  } = useForm<TestFormData>({
    resolver: zodResolver(testSchema),
    defaultValues: {
      serviceName: 'sample-service',
      testType: 'unit',
      environment: 'development',
      commitHash: '',
      testSuite: '',
    },
  });

  const testType = watch('testType');
  const environment = watch('environment');

  const onSubmit = async (data: TestFormData) => {
    setIsPending(true);
    try {
      const request: TestRequest = {
        serviceName: data.serviceName,
        testType: data.testType,
        environment: data.environment,
      };

      if (data.commitHash) {
        request.commitHash = data.commitHash;
      }
      if (data.testSuite) {
        request.testSuite = data.testSuite;
      }

      const response = await axios.post<TestResponse>(`${API_BASE_URL}/tests`, request);
      
      if (response.data.status === 'queued' && response.data.taskId) {
        setLastTaskId(response.data.taskId);
        onTestTriggered?.(response.data.taskId);
        toast({
          title: 'Test Queued',
          description: `Task ID: ${response.data.taskId}`,
        });
      } else {
        toast({
          title: 'Test Skipped',
          description: response.data.reason || 'Tests not required',
          variant: 'default',
        });
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to trigger tests';
      toast({
        title: 'Test Failed',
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
          <FlaskConical className="h-5 w-5" />
          Trigger Tests
        </CardTitle>
        <CardDescription>
          Execute test suites with AI-powered analysis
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
              <Label htmlFor="testType">Test Type</Label>
              <Select
                value={testType}
                onValueChange={(value) =>
                  setValue('testType', value as TestFormData['testType'])
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unit">Unit Tests</SelectItem>
                  <SelectItem value="integration">Integration Tests</SelectItem>
                  <SelectItem value="e2e">E2E Tests</SelectItem>
                  <SelectItem value="performance">Performance Tests</SelectItem>
                  <SelectItem value="security">Security Tests</SelectItem>
                </SelectContent>
              </Select>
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
              <Label htmlFor="commitHash">Commit Hash (optional)</Label>
              <Input
                id="commitHash"
                {...register('commitHash')}
                placeholder="abc1234 or HEAD"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="testSuite">Test Suite (optional)</Label>
              <Input
                id="testSuite"
                {...register('testSuite')}
                placeholder="smoke, regression, etc."
              />
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Triggering Tests...
              </>
            ) : (
              <>
                <FlaskConical className="mr-2 h-4 w-4" />
                Trigger Tests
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
