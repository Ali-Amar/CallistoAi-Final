/**
 * Dashboard Metrics Demo
 * Showcases real-time system health, active builds, and live metrics
 */

import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';
import {
  Zap,
  Activity,
  Database,
  CheckCircle,
  Loader2,
  TrendingUp,
  AlertCircle,
  Clock,
  GitBranch,
  Play,
  Award
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Progress } from '../ui/progress';

interface Service {
  name: string;
  icon: React.ElementType;
  status: 'connected' | 'disconnected';
  color: string;
  description: string;
}

interface Build {
  id: string;
  service: string;
  status: 'running' | 'completed' | 'failed';
  progress: number;
  startTime: Date;
  duration?: number;
}

const services: Service[] = [
  { name: 'Kafka', icon: Zap, status: 'connected', color: 'primary', description: 'Message Broker' },
  { name: 'Redis', icon: Database, status: 'connected', color: 'purple', description: 'Cache Service' },
  { name: 'Neo4j', icon: Activity, status: 'connected', color: 'green', description: 'Graph Database' }
];

const mockBuilds: Omit<Build, 'progress' | 'duration'>[] = [
  { id: 'build-1', service: 'api-service', status: 'running', startTime: new Date(Date.now() - 45000) },
  { id: 'build-2', service: 'auth-service', status: 'running', startTime: new Date(Date.now() - 32000) },
  { id: 'build-3', service: 'frontend', status: 'completed', startTime: new Date(Date.now() - 120000) }
];

export default function DashboardMetricsDemo() {
  const [builds, setBuilds] = useState<Build[]>(
    mockBuilds.map(b => ({ ...b, progress: 0, duration: 0 }))
  );
  const [uptime, setUptime] = useState(0);
  const [metrics, setMetrics] = useState({
    cpu: 45,
    memory: 62,
    activeBuilds: 2,
    completedToday: 24
  });

  // Animate uptime counter
  useEffect(() => {
    const interval = setInterval(() => {
      setUptime(prev => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Animate build progress
  useEffect(() => {
    const interval = setInterval(() => {
      setBuilds(prev => prev.map(build => {
        if (build.status === 'running') {
          const newProgress = Math.min(build.progress + Math.random() * 8, 100);
          const newDuration = Math.floor((Date.now() - build.startTime.getTime()) / 1000);
          
          if (newProgress >= 100) {
            return { ...build, status: 'completed', progress: 100, duration: newDuration };
          }
          return { ...build, progress: newProgress, duration: newDuration };
        }
        return build;
      }));

      // Update metrics
      setMetrics(prev => ({
        ...prev,
        cpu: Math.max(30, Math.min(70, prev.cpu + (Math.random() - 0.5) * 10)),
        memory: Math.max(50, Math.min(80, prev.memory + (Math.random() - 0.5) * 8)),
        activeBuilds: builds.filter(b => b.status === 'running').length,
        completedToday: prev.completedToday + (Math.random() > 0.95 ? 1 : 0)
      }));
    }, 600);

    return () => clearInterval(interval);
  }, [builds]);

  const formatUptime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${hours}h ${minutes}m`;
  };

  const getStatusIcon = (status: Build['status']) => {
    switch (status) {
      case 'completed': return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'running': return <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />;
      case 'failed': return <AlertCircle className="h-4 w-4 text-red-500" />;
    }
  };

  return (
    <div className="w-full h-full bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 rounded-lg p-6">
      <div className="h-full flex flex-col">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-purple-600 bg-clip-text text-transparent">
                CallistoAI Dashboard
              </h2>
              <p className="text-slate-400 text-sm">Real-time System Monitoring & Build Orchestration</p>
            </div>
            <Badge variant="default" className="text-sm px-4 py-2 bg-green-500">
              <Activity className="h-4 w-4 mr-2" />
              All Systems Operational
            </Badge>
          </div>
        </div>

        {/* Service Status Cards */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          {services.map((service, idx) => {
            const ServiceIcon = service.icon;
            return (
              <motion.div
                key={service.name}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.1 }}
              >
                <Card className={`border-${service.color}-500/20 bg-gradient-to-br from-${service.color}-500/5 to-transparent`}>
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-sm font-medium">{service.name}</CardTitle>
                    <ServiceIcon className={`h-4 w-4 text-${service.color}-500`} />
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <div className="text-2xl font-bold text-green-500">Connected</div>
                      <motion.div
                        animate={{
                          scale: [1, 1.2, 1],
                        }}
                        transition={{
                          duration: 2,
                          repeat: Infinity,
                        }}
                        className="w-2 h-2 rounded-full bg-green-500"
                      />
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{service.description}</p>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>

        {/* Metrics Cards */}
        <div className="grid grid-cols-4 gap-4 mb-6">
          <Card className="bg-slate-900/50 border-slate-800">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-slate-500">CPU Usage</span>
                <TrendingUp className="h-3 w-3 text-blue-400" />
              </div>
              <div className="text-2xl font-bold text-white">{Math.round(metrics.cpu)}%</div>
              <Progress value={metrics.cpu} className="mt-2 h-1" />
            </CardContent>
          </Card>

          <Card className="bg-slate-900/50 border-slate-800">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-slate-500">Memory</span>
                <Database className="h-3 w-3 text-purple-400" />
              </div>
              <div className="text-2xl font-bold text-white">{Math.round(metrics.memory)}%</div>
              <Progress value={metrics.memory} className="mt-2 h-1" />
            </CardContent>
          </Card>

          <Card className="bg-slate-900/50 border-slate-800">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-slate-500">Uptime</span>
                <Clock className="h-3 w-3 text-green-400" />
              </div>
              <div className="text-2xl font-bold text-white">{formatUptime(uptime)}</div>
              <p className="text-xs text-slate-500 mt-1">System Uptime</p>
            </CardContent>
          </Card>

          <Card className="bg-slate-900/50 border-slate-800">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-slate-500">Completed</span>
                <Award className="h-3 w-3 text-yellow-400" />
              </div>
              <div className="text-2xl font-bold text-white">{metrics.completedToday}</div>
              <p className="text-xs text-slate-500 mt-1">Builds Today</p>
            </CardContent>
          </Card>
        </div>

        {/* Active Builds */}
        <div className="flex-1 overflow-hidden">
          <Card className="h-full bg-slate-900/50 border-slate-800">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg flex items-center gap-2">
                  <GitBranch className="h-5 w-5 text-blue-400" />
                  Active Builds
                </CardTitle>
                <Badge variant="outline" className="text-xs">
                  {metrics.activeBuilds} running
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <AnimatePresence>
                  {builds.map((build, idx) => (
                    <motion.div
                      key={build.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{ duration: 0.3, delay: idx * 0.1 }}
                    >
                      <Card className={`
                        border-2 transition-all
                        ${build.status === 'completed' ? 'border-green-500/50 bg-green-500/10' :
                          build.status === 'running' ? 'border-blue-500/50 bg-blue-500/10' :
                          'border-red-500/50 bg-red-500/10'}
                      `}>
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-3">
                              {getStatusIcon(build.status)}
                              <div>
                                <p className="text-sm font-semibold text-white">{build.service}</p>
                                <p className="text-xs text-slate-500">Build #{build.id.split('-')[1]}</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <Badge 
                                variant={
                                  build.status === 'completed' ? 'default' :
                                  build.status === 'running' ? 'secondary' : 'destructive'
                                }
                                className="text-xs"
                              >
                                {build.status}
                              </Badge>
                              {build.duration !== undefined && (
                                <p className="text-xs text-slate-500 mt-1">{build.duration}s</p>
                              )}
                            </div>
                          </div>

                          {build.status === 'running' && (
                            <div>
                              <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                                <span>Progress</span>
                                <span>{Math.round(build.progress)}%</span>
                              </div>
                              <Progress value={build.progress} className="h-2" />
                            </div>
                          )}

                          {build.status === 'completed' && (
                            <div className="flex items-center gap-2 text-xs text-green-400">
                              <CheckCircle className="h-3 w-3" />
                              <span>Build completed successfully</span>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
