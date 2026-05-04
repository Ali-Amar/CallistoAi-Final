import { useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ChartContainer, ChartTooltip } from '@/components/ui/chart';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { TrendingUp, CheckCircle2, AlertCircle, Clock, Network } from 'lucide-react';

export interface Deployment {
  taskId: string;
  serviceName: string;
  environment: string;
  status: 'SUCCESS' | 'FAILED' | 'RUNNING' | 'PENDING';
  createdAt: string;
  duration?: number;
  deployedTo?: string;
  commitHash: string;
  buildUrl?: string;
}

export interface DeploymentGraphsProps {
  deployments: Deployment[];
  isLoading?: boolean;
}

const COLORS = {
  success: '#10b981',
  failed: '#ef4444',
  pending: '#f59e0b',
  running: '#3b82f6',
  development: '#8b5cf6',
  staging: '#06b6d4',
  production: '#f97316',
};

export function DeploymentImplementationGraph({ deployments, isLoading }: DeploymentGraphsProps) {
  const chartData = useMemo(() => {
    const services = new Map<string, { dev: number; staging: number; prod: number }>();

    deployments.forEach((deployment) => {
      if (!services.has(deployment.serviceName)) {
        services.set(deployment.serviceName, { dev: 0, staging: 0, prod: 0 });
      }

      const serviceData = services.get(deployment.serviceName)!;
      const env = deployment.environment?.toLowerCase();

      if (deployment.status === 'SUCCESS') {
        if (env === 'development' || env === 'dev') serviceData.dev++;
        else if (env === 'staging') serviceData.staging++;
        else if (env === 'production' || env === 'prod') serviceData.prod++;
      }
    });

    return Array.from(services.entries()).map(([name, envs]) => ({
      name: name.substring(0, 12) + (name.length > 12 ? '...' : ''),
      Development: envs.dev,
      Staging: envs.staging,
      Production: envs.prod,
    }));
  }, [deployments]);

  if (isLoading) {
    return (
      <Card className="border-primary/20">
        <CardHeader>
          <CardTitle>Deployment Implementation Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse h-80 bg-muted rounded" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-primary/20">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-success" />
          Deployment Implementation Status
        </CardTitle>
        <CardDescription>Successful deployments per service and environment</CardDescription>
      </CardHeader>
      <CardContent>
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="name" stroke="#9ca3af" style={{ fontSize: '12px' }} />
              <YAxis stroke="#9ca3af" style={{ fontSize: '12px' }} />
              <Tooltip
                contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151' }}
                labelStyle={{ color: '#f3f4f6' }}
              />
              <Legend />
              <Bar dataKey="Development" fill={COLORS.development} radius={[8, 8, 0, 0]} />
              <Bar dataKey="Staging" fill={COLORS.staging} radius={[8, 8, 0, 0]} />
              <Bar dataKey="Production" fill={COLORS.production} radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-80 flex items-center justify-center text-muted-foreground">
            No deployment data available
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function DeploymentSuccessRateGraph({ deployments, isLoading }: DeploymentGraphsProps) {
  const rateData = useMemo(() => {
    const services = new Map<string, { success: number; failed: number }>();

    deployments.forEach((deployment) => {
      if (!services.has(deployment.serviceName)) {
        services.set(deployment.serviceName, { success: 0, failed: 0 });
      }

      const serviceData = services.get(deployment.serviceName)!;
      if (deployment.status === 'SUCCESS') {
        serviceData.success++;
      } else if (deployment.status === 'FAILED') {
        serviceData.failed++;
      }
    });

    return Array.from(services.entries()).map(([name, data]) => ({
      name: name.substring(0, 12) + (name.length > 12 ? '...' : ''),
      Successful: data.success,
      Failed: data.failed,
      successRate: data.success + data.failed > 0 
        ? Math.round((data.success / (data.success + data.failed)) * 100)
        : 0,
    }));
  }, [deployments]);

  if (isLoading) {
    return (
      <Card className="border-accent/20">
        <CardHeader>
          <CardTitle>Success Rate Overview</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse h-80 bg-muted rounded" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-accent/20">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-accent" />
          Deployment Success Rates
        </CardTitle>
        <CardDescription>Success vs failure ratio per service</CardDescription>
      </CardHeader>
      <CardContent>
        {rateData.length > 0 ? (
          <div className="space-y-4">
            {rateData.map((item) => (
              <div key={item.name} className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{item.name}</span>
                  <span className="text-success font-bold">{item.successRate}%</span>
                </div>
                <div className="w-full bg-muted rounded-full h-2">
                  <div
                    className="h-full bg-gradient-to-r from-success to-accent rounded-full transition-all"
                    style={{ width: `${item.successRate}%` }}
                  />
                </div>
                <div className="flex gap-4 text-xs text-muted-foreground">
                  <span>✓ {item.Successful} succeeded</span>
                  <span>✗ {item.Failed} failed</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="h-64 flex items-center justify-center text-muted-foreground">
            No deployment data available
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function DeploymentStatusDistribution({ deployments, isLoading }: DeploymentGraphsProps) {
  const statusData = useMemo(() => {
    const status = {
      SUCCESS: 0,
      FAILED: 0,
      RUNNING: 0,
      PENDING: 0,
    };

    deployments.forEach((deployment) => {
      const deploymentStatus = deployment.status?.toUpperCase();
      if (deploymentStatus in status) {
        status[deploymentStatus as keyof typeof status]++;
      }
    });

    return [
      { name: 'Successful', value: status.SUCCESS, fill: COLORS.success },
      { name: 'Failed', value: status.FAILED, fill: COLORS.failed },
      { name: 'Running', value: status.RUNNING, fill: COLORS.running },
      { name: 'Pending', value: status.PENDING, fill: COLORS.pending },
    ].filter((item) => item.value > 0);
  }, [deployments]);

  if (isLoading) {
    return (
      <Card className="border-primary/20">
        <CardHeader>
          <CardTitle>Deployment Status Distribution</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse h-80 bg-muted rounded" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-primary/20">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlertCircle className="h-5 w-5 text-primary" />
          Overall Deployment Status
        </CardTitle>
        <CardDescription>Distribution of all deployment states</CardDescription>
      </CardHeader>
      <CardContent>
        {statusData.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={statusData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, value, percent }) =>
                  `${name} (${value}) ${(percent * 100).toFixed(0)}%`
                }
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                {statusData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.fill} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151' }} />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-80 flex items-center justify-center text-muted-foreground">
            No deployment data available
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function DeploymentTimelineGraph({ deployments, isLoading }: DeploymentGraphsProps) {
  const timelineData = useMemo(() => {
    const hourlyData = new Map<string, { success: number; failed: number; running: number }>();

    deployments.forEach((deployment) => {
      // Validate date before processing
      if (!deployment.createdAt) return;
      
      const date = new Date(deployment.createdAt);
      
      // Skip invalid dates
      if (isNaN(date.getTime())) return;
      
      const hour = date.toISOString().slice(0, 13) + ':00';

      if (!hourlyData.has(hour)) {
        hourlyData.set(hour, { success: 0, failed: 0, running: 0 });
      }

      const data = hourlyData.get(hour)!;
      if (deployment.status === 'SUCCESS') data.success++;
      else if (deployment.status === 'FAILED') data.failed++;
      else if (deployment.status === 'RUNNING') data.running++;
    });

    return Array.from(hourlyData.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([hour, data]) => ({
        hour: new Date(hour).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
        ...data,
      }));
  }, [deployments]);

  if (isLoading) {
    return (
      <Card className="border-primary/20">
        <CardHeader>
          <CardTitle>Deployment Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse h-80 bg-muted rounded" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-primary/20">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-primary" />
          Deployment Activity Timeline
        </CardTitle>
        <CardDescription>Deployments over the last 12 hours</CardDescription>
      </CardHeader>
      <CardContent>
        {timelineData.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={timelineData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="hour" stroke="#9ca3af" style={{ fontSize: '12px' }} />
              <YAxis stroke="#9ca3af" style={{ fontSize: '12px' }} />
              <Tooltip
                contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151' }}
                labelStyle={{ color: '#f3f4f6' }}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="success"
                stroke={COLORS.success}
                strokeWidth={2}
                name="Successful"
              />
              <Line
                type="monotone"
                dataKey="failed"
                stroke={COLORS.failed}
                strokeWidth={2}
                name="Failed"
              />
              <Line
                type="monotone"
                dataKey="running"
                stroke={COLORS.running}
                strokeWidth={2}
                name="Running"
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-80 flex items-center justify-center text-muted-foreground">
            No deployment data available
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function EnvironmentImplementationStats({ deployments, isLoading }: DeploymentGraphsProps) {
  const envStats = useMemo(() => {
    const environments = new Map<string, { total: number; implemented: number }>();

    deployments.forEach((deployment) => {
      const env = deployment.environment || 'Unknown';
      if (!environments.has(env)) {
        environments.set(env, { total: 0, implemented: 0 });
      }

      const envData = environments.get(env)!;
      envData.total++;
      if (deployment.status === 'SUCCESS') {
        envData.implemented++;
      }
    });

    return Array.from(environments.entries()).map(([name, data]) => ({
      name,
      total: data.total,
      implemented: data.implemented,
      percentage: data.total > 0 ? Math.round((data.implemented / data.total) * 100) : 0,
    }));
  }, [deployments]);

  if (isLoading) {
    return (
      <Card className="border-success/20">
        <CardHeader>
          <CardTitle>Environment Implementation</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 bg-muted rounded" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-success/20">
      <CardHeader>
        <CardTitle>Implementation by Environment</CardTitle>
        <CardDescription>Successful deployments per environment</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {envStats.length > 0 ? (
          envStats.map((env) => (
            <div key={env.name} className="space-y-2 p-4 rounded-lg bg-muted/50">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm">{env.name}</span>
                <Badge variant="secondary">{env.implemented}/{env.total}</Badge>
              </div>
              <Progress value={env.percentage} className="h-2" />
              <p className="text-xs text-muted-foreground">{env.percentage}% Implemented</p>
            </div>
          ))
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            No environment data available
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface GraphNode {
  id: string;
  label: string;
  type: string;
  implemented?: boolean;
  properties?: Record<string, unknown>;
}

interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: string;
  implemented?: boolean;
}

export function DeploymentGraphVisualization({ deployments, isLoading }: DeploymentGraphsProps) {
  const graphData = useMemo(() => {
    // Define the standard deployment graph structure
    const standardNodes: GraphNode[] = [
      { id: 'source', label: 'Source Code', type: 'Source' },
      { id: 'build', label: 'Build Pipeline', type: 'Build' },
      { id: 'test', label: 'Test Suite', type: 'Test' },
      { id: 'artifacts', label: 'Artifacts', type: 'Artifact' },
      { id: 'dev', label: 'Dev Environment', type: 'Environment' },
      { id: 'staging', label: 'Staging Environment', type: 'Environment' },
      { id: 'prod', label: 'Production Environment', type: 'Environment' },
      { id: 'monitor', label: 'Monitoring', type: 'Monitor' },
      { id: 'rollback', label: 'Rollback System', type: 'System' },
    ];

    const standardEdges: GraphEdge[] = [
      { id: 'e1', source: 'source', target: 'build', type: 'TRIGGERS' },
      { id: 'e2', source: 'build', target: 'test', type: 'RUNS' },
      { id: 'e3', source: 'test', target: 'artifacts', type: 'PRODUCES' },
      { id: 'e4', source: 'artifacts', target: 'dev', type: 'DEPLOYS_TO' },
      { id: 'e5', source: 'dev', target: 'staging', type: 'PROMOTES_TO' },
      { id: 'e6', source: 'staging', target: 'prod', type: 'PROMOTES_TO' },
      { id: 'e7', source: 'prod', target: 'monitor', type: 'MONITORED_BY' },
      { id: 'e8', source: 'monitor', target: 'rollback', type: 'TRIGGERS_ON_FAILURE' },
    ];

    // Determine which nodes and edges are implemented based on successful deployments
    const implementedEnvs = new Set(
      deployments
        .filter(d => d.status === 'SUCCESS')
        .map(d => d.environment?.toLowerCase())
    );

    const implementedNodes = standardNodes.map(node => ({
      ...node,
      implemented: 
        node.type === 'Source' || 
        node.type === 'Build' || 
        node.type === 'Test' || 
        node.type === 'Artifact' ||
        (node.id === 'dev' && implementedEnvs.has('development')) ||
        (node.id === 'staging' && implementedEnvs.has('staging')) ||
        (node.id === 'prod' && (implementedEnvs.has('production') || implementedEnvs.has('prod'))) ||
        node.type === 'Monitor' ||
        node.type === 'System'
    }));

    const implementedEdges = standardEdges.map(edge => {
      const sourceNode = implementedNodes.find(n => n.id === edge.source);
      const targetNode = implementedNodes.find(n => n.id === edge.target);
      return {
        ...edge,
        implemented: sourceNode?.implemented && targetNode?.implemented
      };
    });

    const implementationRate = Math.round(
      (implementedNodes.filter(n => n.implemented).length / implementedNodes.length) * 100
    );

    return {
      nodes: implementedNodes,
      edges: implementedEdges,
      implementationRate,
      implementedCount: implementedNodes.filter(n => n.implemented).length,
      totalCount: implementedNodes.length
    };
  }, [deployments]);

  if (isLoading) {
    return (
      <Card className="border-primary/20">
        <CardHeader>
          <CardTitle>Deployment Graph Structure</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse h-96 bg-muted rounded" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-primary/20">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Network className="h-5 w-5 text-primary" />
          Deployment Graph Implementation
        </CardTitle>
        <CardDescription>Standard deployment pipeline structure and implementation status</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Implementation Progress */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-semibold">Graph Implementation</span>
            <Badge variant="secondary" className="text-lg px-3 py-1">
              {graphData.implementedCount}/{graphData.totalCount}
            </Badge>
          </div>
          <Progress value={graphData.implementationRate} className="h-3" />
          <p className="text-sm text-muted-foreground">
            {graphData.implementationRate}% of standard deployment graph implemented
          </p>
        </div>

        {/* Node Visualization */}
        <div className="space-y-4">
          <div>
            <h4 className="text-sm font-semibold mb-3">Pipeline Components</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {graphData.nodes.map((node) => (
                <div
                  key={node.id}
                  className={`p-3 rounded-lg border-2 transition-all ${
                    node.implemented
                      ? 'border-success bg-success/10'
                      : 'border-muted bg-muted/30'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <div
                      className={`w-3 h-3 rounded-full mt-1 flex-shrink-0 ${
                        node.implemented ? 'bg-success' : 'bg-muted'
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm">{node.label}</p>
                      <p className="text-xs text-muted-foreground">{node.type}</p>
                      {node.implemented && (
                        <Badge variant="outline" className="mt-1 bg-success/20 text-success border-success/30">
                          ✓ Implemented
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Edge/Connection Visualization */}
          <div>
            <h4 className="text-sm font-semibold mb-3">Pipeline Connections</h4>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {graphData.edges.map((edge) => (
                <div
                  key={edge.id}
                  className={`p-2 rounded text-xs ${
                    edge.implemented
                      ? 'bg-success/10 text-success'
                      : 'bg-muted/50 text-muted-foreground'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className={edge.implemented ? '✓' : '○'}>
                      {' '}
                    </span>
                    <span className="font-mono">
                      {graphData.nodes.find(n => n.id === edge.source)?.label || edge.source}
                    </span>
                    <span className="text-xs opacity-75">→</span>
                    <span className="font-mono">
                      {graphData.nodes.find(n => n.id === edge.target)?.label || edge.target}
                    </span>
                    <span className="ml-auto opacity-75">({edge.type})</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Implementation Details */}
          <div className="pt-4 border-t space-y-2">
            <h4 className="text-sm font-semibold">Implementation Status</h4>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="p-3 rounded-lg bg-success/10">
                <p className="text-xs text-muted-foreground">Implemented</p>
                <p className="font-bold text-success">{graphData.implementedCount}</p>
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <p className="text-xs text-muted-foreground">Remaining</p>
                <p className="font-bold">{graphData.totalCount - graphData.implementedCount}</p>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
