import { useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, TrendingDown, Activity } from 'lucide-react';
import { useMetrics } from '@/hooks/use-metrics';

export interface MetricsChartProps {
  title: string;
  description?: string;
  height?: string;
}

export function SystemHealthChart({ title, description }: MetricsChartProps) {
  const { metrics, isLoading } = useMetrics(5000);

  const healthStatus = useMemo(() => {
    if (!metrics) return { status: 'unknown', color: 'text-gray-500' };

    const infrastructure = metrics.infrastructure;
    const kafkaHealthy = infrastructure.kafka === 'healthy';
    const redisHealthy = infrastructure.redis === 'healthy';

    if (kafkaHealthy && redisHealthy) {
      return { status: 'All Systems Healthy', color: 'text-green-600' };
    } else if (!kafkaHealthy || !redisHealthy) {
      return { status: 'System Degraded', color: 'text-red-600' };
    }

    return { status: 'Partially Healthy', color: 'text-yellow-600' };
  }, [metrics]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          {title}
          <Activity className="h-5 w-5 text-primary" />
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-6">
        {isLoading ? (
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-muted rounded" />
            <div className="h-4 bg-muted rounded w-3/4" />
          </div>
        ) : (
          <>
            <div className="space-y-4">
              {metrics && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Kafka</span>
                    <Badge
                      variant={
                        metrics.infrastructure.kafka === 'healthy' ? 'default' : 'destructive'
                      }
                    >
                      {metrics.infrastructure.kafka}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Redis</span>
                    <Badge
                      variant={
                        metrics.infrastructure.redis === 'healthy' ? 'default' : 'destructive'
                      }
                    >
                      {metrics.infrastructure.redis}
                    </Badge>
                  </div>
                  <div className="pt-4 border-t">
                    <div className={`text-lg font-semibold ${healthStatus.color}`}>
                      {healthStatus.status}
                    </div>
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function ServiceStatusChart({ title, description }: MetricsChartProps) {
  const { metrics, isLoading } = useMetrics(5000);

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-muted rounded" />
            <div className="h-4 bg-muted rounded w-3/4" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-4">
        {metrics?.services && (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                <div className="text-2xl font-bold text-green-600">
                  {metrics.services.healthy}
                </div>
                <p className="text-xs text-green-700 mt-1">Healthy</p>
              </div>
              <div className="bg-yellow-50 rounded-lg p-4 border border-yellow-200">
                <div className="text-2xl font-bold text-yellow-600">
                  {metrics.services.degraded}
                </div>
                <p className="text-xs text-yellow-700 mt-1">Degraded</p>
              </div>
              <div className="bg-red-50 rounded-lg p-4 border border-red-200">
                <div className="text-2xl font-bold text-red-600">{metrics.services.down}</div>
                <p className="text-xs text-red-700 mt-1">Down</p>
              </div>
              <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                <div className="text-2xl font-bold text-blue-600">
                  {metrics.services.total}
                </div>
                <p className="text-xs text-blue-700 mt-1">Total</p>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="pt-4 border-t space-y-2">
              <div className="text-xs text-muted-foreground font-medium">Service Health Distribution</div>
              <div className="flex gap-1 h-2 rounded-full overflow-hidden bg-muted">
                {metrics.services.total > 0 && (
                  <>
                    {metrics.services.healthy > 0 && (
                      <div
                        className="bg-green-500"
                        style={{
                          width: `${(metrics.services.healthy / metrics.services.total) * 100}%`,
                        }}
                      />
                    )}
                    {metrics.services.degraded > 0 && (
                      <div
                        className="bg-yellow-500"
                        style={{
                          width: `${(metrics.services.degraded / metrics.services.total) * 100}%`,
                        }}
                      />
                    )}
                    {metrics.services.down > 0 && (
                      <div
                        className="bg-red-500"
                        style={{
                          width: `${(metrics.services.down / metrics.services.total) * 100}%`,
                        }}
                      />
                    )}
                  </>
                )}
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function WorkerStatusChart({ title, description }: MetricsChartProps) {
  const { metrics, isLoading } = useMetrics(5000);

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-muted rounded" />
            <div className="h-4 bg-muted rounded w-3/4" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-4">
        {metrics?.workers && (
          <>
            <div className="space-y-4">
              {/* Build Workers */}
              <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-purple-900">Build Workers</span>
                  <Badge variant="outline" className="bg-purple-100 text-purple-700 border-purple-300">
                    {metrics.workers.build.status}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Active</p>
                    <p className="text-lg font-bold text-purple-600">
                      {metrics.workers.build.count}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Queue Depth</p>
                    <p className="text-lg font-bold text-purple-600">
                      {metrics.workers.build.queueDepth}
                    </p>
                  </div>
                </div>
              </div>

              {/* Test Workers */}
              <div className="bg-cyan-50 rounded-lg p-4 border border-cyan-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-cyan-900">Test Workers</span>
                  <Badge variant="outline" className="bg-cyan-100 text-cyan-700 border-cyan-300">
                    {metrics.workers.test.status}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Active</p>
                    <p className="text-lg font-bold text-cyan-600">{metrics.workers.test.count}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Queue Depth</p>
                    <p className="text-lg font-bold text-cyan-600">
                      {metrics.workers.test.queueDepth}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Queue Load Indicator */}
            <div className="pt-4 border-t space-y-2">
              <div className="text-xs text-muted-foreground font-medium">Total Queue Load</div>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <div className="h-8 bg-gradient-to-t from-primary/50 to-primary rounded flex items-end justify-center text-xs font-bold text-white">
                    {metrics.workers.build.queueDepth + metrics.workers.test.queueDepth}
                  </div>
                </div>
                <span className="text-xs text-muted-foreground">tasks</span>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function MemoryMetricsChart({ title, description }: MetricsChartProps) {
  const { metrics, isLoading } = useMetrics(5000);

  const memoryUsagePercent = useMemo(() => {
    if (!metrics?.system) return 0;
    const { heapUsed, heapTotal } = metrics.system.memory;
    return Math.round((heapUsed / heapTotal) * 100);
  }, [metrics]);

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-muted rounded" />
            <div className="h-4 bg-muted rounded w-3/4" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          {title}
          {memoryUsagePercent > 80 ? (
            <TrendingUp className="h-5 w-5 text-red-500" />
          ) : (
            <TrendingDown className="h-5 w-5 text-green-500" />
          )}
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-4">
        {metrics?.system && (
          <>
            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">Heap Memory</span>
                  <span className="text-sm font-bold">{memoryUsagePercent}%</span>
                </div>
                <div className="w-full bg-muted rounded-full h-3">
                  <div
                    className={`h-full rounded-full transition-all ${
                      memoryUsagePercent > 80
                        ? 'bg-red-500'
                        : memoryUsagePercent > 50
                          ? 'bg-yellow-500'
                          : 'bg-green-500'
                    }`}
                    style={{ width: `${memoryUsagePercent}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-2 text-sm">
                <div className="bg-muted/50 rounded p-3">
                  <p className="text-xs text-muted-foreground mb-1">Used</p>
                  <p className="font-bold">{metrics.system.memory.heapUsed} MB</p>
                </div>
                <div className="bg-muted/50 rounded p-3">
                  <p className="text-xs text-muted-foreground mb-1">Total</p>
                  <p className="font-bold">{metrics.system.memory.heapTotal} MB</p>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t text-xs text-muted-foreground">
              <p>Uptime: {Math.floor(metrics.system.uptime / 60)} minutes</p>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
