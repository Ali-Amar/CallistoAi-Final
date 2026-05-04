/**
 * Dashboard Pipeline Demo
 * Showcases Build → Test → Deploy workflow from Dashboard
 */

import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';
import {
  Settings,
  TestTube2,
  Rocket,
  CheckCircle,
  XCircle,
  Clock,
  Loader2,
  Play,
  Package,
  GitBranch,
  Server
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Progress } from '../ui/progress';

interface PipelineStage {
  id: string;
  name: string;
  icon: React.ElementType;
  status: 'pending' | 'running' | 'completed' | 'failed';
  logs: string[];
  duration?: number;
}

const stages: Omit<PipelineStage, 'status' | 'logs' | 'duration'>[] = [
  { id: 'build', name: 'Build', icon: Settings },
  { id: 'test', name: 'Test', icon: TestTube2 },
  { id: 'deploy', name: 'Deploy', icon: Rocket }
];

const buildLogs = [
  '📦 Cloning repository: github.com/user/api-service',
  '🔍 Analyzing dependencies...',
  '⚙️ Installing npm packages...',
  '🔨 Running build command: npm run build',
  '✅ Build artifacts generated successfully',
  '📤 Uploading to artifact registry...'
];

const testLogs = [
  '🧪 Setting up test environment...',
  '🔬 Running unit tests...',
  '✓ 45/45 unit tests passed',
  '🔬 Running integration tests...',
  '✓ 12/12 integration tests passed',
  '📊 Test coverage: 87%'
];

const deployLogs = [
  '🚀 Preparing deployment to staging...',
  '🐳 Building Docker image: api-service:v1.2.3',
  '📤 Pushing image to container registry...',
  '☸️ Deploying to Kubernetes cluster...',
  '🔄 Rolling update in progress...',
  '✅ Deployment successful!',
  '🌐 Service available at: https://api-staging.callisto.ai'
];

const allLogs = [buildLogs, testLogs, deployLogs];

export default function DashboardPipelineDemo() {
  const [pipelineStages, setPipelineStages] = useState<PipelineStage[]>(
    stages.map(s => ({ ...s, status: 'pending', logs: [], duration: 0 }))
  );
  const [currentStageIndex, setCurrentStageIndex] = useState(-1);
  const [currentLogIndex, setCurrentLogIndex] = useState(0);
  const [isStarted, setIsStarted] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!isStarted) {
      // Auto-start after 500ms
      const timer = setTimeout(() => setIsStarted(true), 500);
      return () => clearTimeout(timer);
    }

    if (currentStageIndex === -1) {
      // Start first stage
      setCurrentStageIndex(0);
      setPipelineStages(prev => prev.map((s, i) => 
        i === 0 ? { ...s, status: 'running' } : s
      ));
      return;
    }

    const currentStage = pipelineStages[currentStageIndex];
    const currentStageLogs = allLogs[currentStageIndex];

    if (currentLogIndex < currentStageLogs.length) {
      // Add next log
      const timer = setTimeout(() => {
        setPipelineStages(prev => prev.map((s, i) => 
          i === currentStageIndex 
            ? { ...s, logs: [...s.logs, currentStageLogs[currentLogIndex]] }
            : s
        ));
        setCurrentLogIndex(prev => prev + 1);
        setProgress(prev => Math.min(prev + (100 / 18), 100)); // 18 total logs
      }, 600);
      return () => clearTimeout(timer);
    }

    // Stage completed, move to next
    if (currentStageIndex < pipelineStages.length - 1) {
      const timer = setTimeout(() => {
        setPipelineStages(prev => prev.map((s, i) => {
          if (i === currentStageIndex) return { ...s, status: 'completed', duration: Math.floor(Math.random() * 30) + 15 };
          if (i === currentStageIndex + 1) return { ...s, status: 'running' };
          return s;
        }));
        setCurrentStageIndex(prev => prev + 1);
        setCurrentLogIndex(0);
      }, 1000);
      return () => clearTimeout(timer);
    }

    // All stages completed
    if (currentStageIndex === pipelineStages.length - 1 && currentStage.status === 'running') {
      const timer = setTimeout(() => {
        setPipelineStages(prev => prev.map((s, i) =>
          i === currentStageIndex 
            ? { ...s, status: 'completed', duration: Math.floor(Math.random() * 30) + 15 }
            : s
        ));
        setProgress(100);

        // Reset after 3 seconds
        setTimeout(() => {
          setPipelineStages(stages.map(s => ({ ...s, status: 'pending', logs: [], duration: 0 })));
          setCurrentStageIndex(-1);
          setCurrentLogIndex(0);
          setIsStarted(false);
          setProgress(0);
        }, 3000);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [isStarted, currentStageIndex, currentLogIndex, pipelineStages]);

  const getStatusIcon = (status: PipelineStage['status']) => {
    switch (status) {
      case 'completed': return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'running': return <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />;
      case 'failed': return <XCircle className="h-5 w-5 text-red-500" />;
      default: return <Clock className="h-5 w-5 text-slate-500" />;
    }
  };

  const getStatusColor = (status: PipelineStage['status']) => {
    switch (status) {
      case 'completed': return 'border-green-500/50 bg-green-500/10';
      case 'running': return 'border-blue-500/50 bg-blue-500/10';
      case 'failed': return 'border-red-500/50 bg-red-500/10';
      default: return 'border-slate-700 bg-slate-800/50';
    }
  };

  return (
    <div className="w-full h-full bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 rounded-lg p-6">
      <div className="h-full flex flex-col">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-2xl font-bold text-white mb-1">Integrated Pipeline Execution</h2>
              <p className="text-slate-400 text-sm">Build → Test → Deploy Workflow</p>
            </div>
            <Badge variant={progress === 100 ? "default" : 'secondary'} className="text-sm px-4 py-2">
              <GitBranch className="h-4 w-4 mr-2" />
              {progress === 100 ? 'Completed' : 'In Progress'}
            </Badge>
          </div>

          {/* Project Info */}
          <Card className="bg-slate-900/50 border-slate-800">
            <CardContent className="p-4">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-slate-500 mb-1">Project</p>
                  <p className="text-sm font-medium text-white flex items-center gap-2">
                    <Package className="h-4 w-4" />
                    api-service
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 mb-1">Environment</p>
                  <p className="text-sm font-medium text-white flex items-center gap-2">
                    <Server className="h-4 w-4" />
                    staging
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 mb-1">Progress</p>
                  <p className="text-sm font-medium text-white">{Math.round(progress)}%</p>
                </div>
              </div>
              <Progress value={progress} className="mt-3 h-2" />
            </CardContent>
          </Card>
        </div>

        {/* Pipeline Stages */}
        <div className="flex-1 grid grid-cols-3 gap-4 overflow-hidden">
          {pipelineStages.map((stage, idx) => {
            const StageIcon = stage.icon;
            return (
              <motion.div
                key={stage.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
                className="flex flex-col"
              >
                <Card className={`h-full flex flex-col border-2 ${getStatusColor(stage.status)} transition-all`}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <StageIcon className="h-5 w-5 text-slate-300" />
                        <CardTitle className="text-lg">{stage.name}</CardTitle>
                      </div>
                      {getStatusIcon(stage.status)}
                    </div>
                    {stage.duration && stage.status === 'completed' && (
                      <p className="text-xs text-slate-500 mt-1">
                        Completed in {stage.duration}s
                      </p>
                    )}
                  </CardHeader>
                  <CardContent className="flex-1 overflow-hidden pb-4">
                    <div className="h-full bg-slate-950/50 rounded border border-slate-800 p-3 overflow-y-auto">
                      <AnimatePresence>
                        {stage.logs.map((log, logIdx) => (
                          <motion.div
                            key={`${stage.id}-${logIdx}`}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.3 }}
                            className="text-xs font-mono text-slate-300 mb-2 flex items-start gap-2"
                          >
                            <span className="text-slate-600 flex-shrink-0">{(logIdx + 1).toString().padStart(2, '0')}</span>
                            <span className="flex-1">{log}</span>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                      {stage.status === 'running' && stage.logs.length === 0 && (
                        <div className="text-xs text-slate-500 italic">Initializing...</div>
                      )}
                      {stage.status === 'pending' && (
                        <div className="text-xs text-slate-600 italic">Waiting...</div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Connection Arrow */}
                {idx < pipelineStages.length - 1 && (
                  <div className="absolute top-1/2 right-0 transform translate-x-1/2 -translate-y-1/2 z-10">
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: stage.status === 'completed' ? 1 : 0.5 }}
                      transition={{ duration: 0.3 }}
                      className={`
                        w-8 h-8 rounded-full flex items-center justify-center
                        ${stage.status === 'completed' ? 'bg-green-500' : 'bg-slate-700'}
                      `}
                    >
                      <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </motion.div>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>

        {/* Summary */}
        {progress === 100 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="mt-6"
          >
            <Card className="bg-gradient-to-r from-green-500/20 to-blue-500/20 border-green-500/50">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <CheckCircle className="h-8 w-8 text-green-500" />
                  <div>
                    <p className="font-semibold text-white">Pipeline Completed Successfully!</p>
                    <p className="text-sm text-slate-300">Service deployed to staging environment</p>
                  </div>
                </div>
                <Badge variant="outline" className="text-green-400 border-green-500">
                  ✓ All stages passed
                </Badge>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </div>
    </div>
  );
}
