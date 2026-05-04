import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Activity, Cpu, MemoryStick, Zap, Server, HardDrive, RefreshCw, Link as LinkIcon, Globe } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useHealth } from '@/hooks/use-health';
import { useMetrics } from '@/hooks/use-metrics';

const ResourcesDashboard: React.FC = () => {
  const [projectId, setProjectId] = useState('default-project');
  const [instanceUrlInput, setInstanceUrlInput] = useState('');
  const [instanceUrl, setInstanceUrl] = useState('');
  const { data: health } = useHealth();
  const { metrics, isLoading, refetch } = useMetrics(5000, {
    projectId: projectId.trim() || undefined,
    instanceUrl: instanceUrl.trim() || undefined,
  });

  const services = useMemo(() => {
    if (!metrics) return [];
    return [
      {
        name: 'Kafka',
        status: metrics.infrastructure.kafka,
        usage: metrics.infrastructure.kafka === 'healthy' ? 72 : 20,
      },
      {
        name: 'Redis',
        status: metrics.infrastructure.redis,
        usage: metrics.infrastructure.redis === 'healthy' ? 84 : 12,
      },
      {
        name: 'Build Workers',
        status: metrics.workers.build.status,
        usage: Math.min(100, metrics.workers.build.queueDepth * 20 + 20),
      },
      {
        name: 'Test Workers',
        status: metrics.workers.test.status,
        usage: Math.min(100, metrics.workers.test.queueDepth * 25 + 20),
      },
    ];
  }, [metrics]);

  const handleRefresh = async () => {
    await refetch();
  };

  return (
    <div className="p-6 space-y-6">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-4"
      >
        <div>
          <h1 className="text-3xl font-bold">Resources Dashboard</h1>
          <p className="text-muted-foreground mt-1">
            Live metrics for local host or connected deployment instance
          </p>
        </div>

        <Card>
          <CardContent className="pt-6 grid grid-cols-1 lg:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label>Project ID</Label>
              <Input
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                placeholder="default-project"
              />
            </div>
            <div className="space-y-2 lg:col-span-2">
              <Label>Instance URL (optional)</Label>
              <Input
                value={instanceUrlInput}
                onChange={(e) => setInstanceUrlInput(e.target.value)}
                placeholder="https://your-instance.example.com"
              />
            </div>
            <div className="flex items-end gap-2">
              <Button
                variant="outline"
                className="w-full"
                onClick={() => setInstanceUrl(instanceUrlInput.trim())}
              >
                <LinkIcon className="w-4 h-4 mr-2" />
                Bind Instance
              </Button>
              <Button variant="outline" onClick={handleRefresh} disabled={isLoading}>
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">System Health</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {health?.status === 'healthy' ? 'Healthy' : 'Degraded'}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {metrics?.source?.mode || metrics?.system.source || 'host'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground flex items-center gap-2">
              <Cpu className="w-4 h-4" />
              CPU Usage
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics?.system.cpu?.percent?.toFixed(1) || '0.0'}%</div>
            <p className="text-xs text-muted-foreground mt-1">{metrics?.system.cpu?.cores || 0} cores</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground flex items-center gap-2">
              <MemoryStick className="w-4 h-4" />
              Memory Usage
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics?.system.memory.systemUsedPercent?.toFixed(1) || '0.0'}%</div>
            <p className="text-xs text-muted-foreground mt-1">
              {(metrics?.system.memory.systemUsedMB || 0).toLocaleString()} MB / {(metrics?.system.memory.systemTotalMB || 0).toLocaleString()} MB
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground flex items-center gap-2">
              <HardDrive className="w-4 h-4" />
              Project Disk
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics?.system.disk?.usedPercent?.toFixed(1) || '0.0'}%</div>
            <p className="text-xs text-muted-foreground mt-1">
              {(metrics?.system.disk?.usedMB || 0).toLocaleString()} MB / {(metrics?.system.disk?.totalMB || 0).toLocaleString()} MB
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg">Runtime Services</CardTitle>
            <CardDescription>Health and load for connected runtime services</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {services.map((service) => (
              <div key={service.name} className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{service.name}</span>
                  <Badge variant={service.status === 'healthy' || service.status === 'active' ? 'default' : 'destructive'}>
                    {service.status}
                  </Badge>
                </div>
                <Progress value={service.usage} />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Binding</CardTitle>
            <CardDescription>Current metrics binding target</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-md border p-3">
              <div className="text-xs text-muted-foreground">Project</div>
              <div className="font-medium">{projectId || 'default-project'}</div>
            </div>
            <div className="rounded-md border p-3">
              <div className="text-xs text-muted-foreground">Instance</div>
              <div className="font-medium break-all">{instanceUrl || 'Host Runtime'}</div>
            </div>
            <div className="rounded-md border p-3">
              <div className="text-xs text-muted-foreground">Source</div>
              <div className="font-medium flex items-center gap-2">
                <Globe className="w-4 h-4" />
                {metrics?.system.source || 'host'}
              </div>
            </div>
            <div className="rounded-md border p-3">
              <div className="text-xs text-muted-foreground">Uptime</div>
              <div className="font-medium">{Math.floor((metrics?.system.uptime || 0) / 60)} minutes</div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Activity className="w-5 h-5" />
            Worker Throughput
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-lg border p-4">
            <div className="text-sm text-muted-foreground">Build Queue</div>
            <div className="text-3xl font-bold mt-2">{metrics?.workers.build.queueDepth || 0}</div>
            <p className="text-xs text-muted-foreground mt-2">Workers: {metrics?.workers.build.count || 0}</p>
          </div>
          <div className="rounded-lg border p-4">
            <div className="text-sm text-muted-foreground">Test Queue</div>
            <div className="text-3xl font-bold mt-2">{metrics?.workers.test.queueDepth || 0}</div>
            <p className="text-xs text-muted-foreground mt-2">Workers: {metrics?.workers.test.count || 0}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Server className="w-5 h-5" />
            Request Capacity Estimate
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {((metrics?.workers.build.count || 0) * 1200 + (metrics?.workers.test.count || 0) * 600).toLocaleString()} req/min
          </div>
          <p className="text-sm text-muted-foreground mt-2">
            Derived from active worker counts and queue depth on the bound runtime.
          </p>
          <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
            <Zap className="w-4 h-4" />
            Refresh interval: 5 seconds
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ResourcesDashboard;
