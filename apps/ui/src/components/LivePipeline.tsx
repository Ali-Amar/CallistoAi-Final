/**
 * Live Pipeline Visualization Component
 * Shows real-time pipeline execution with animated nodes
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  GitBranch, 
  CheckCircle, 
  XCircle, 
  Clock, 
  AlertCircle, 
  RefreshCw, 
  Loader2,
  Download,
  Search,
  Hammer,
  TestTube,
  Rocket,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ExternalLink
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useToast } from '@/hooks/use-toast';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

interface PipelineNode {
  id: string;
  type: 'clone' | 'analyze' | 'build' | 'test' | 'deploy' | 'error' | 'success';
  label: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  errorMessage?: string;
  duration?: number;
  startTime?: string;
  endTime?: string;
}

interface PipelineEdge {
  id: string;
  source: string;
  target: string;
  type: 'next' | 'triggers' | 'caused_error' | 'resolved_by';
  label?: string;
}

interface Pipeline {
  id: string;
  userId: string;
  projectUrl: string;
  projectName: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  environment: string;
  nodes: PipelineNode[];
  edges: PipelineEdge[];
  errorCount: number;
  createdAt: string;
}

interface ErrorWarning {
  step: string;
  message: string;
  occurrences: number;
  suggestedFix?: string;
}

interface LivePipelineProps {
  workflowId?: string;
  pipelineId?: string;
  onPipelineUpdate?: (pipeline: Pipeline) => void;
}

export const LivePipeline = ({ workflowId, pipelineId, onPipelineUpdate }: LivePipelineProps) => {
  const { toast } = useToast();
  const [pipeline, setPipeline] = useState<Pipeline | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [warnings, setWarnings] = useState<ErrorWarning[]>([]);
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());
  const [progress, setProgress] = useState(0);
  const eventSourceRef = useRef<EventSource | null>(null);

  const getNodeIcon = (node: PipelineNode) => {
    const icons: Record<string, React.ReactNode> = {
      clone: <Download className="h-4 w-4" />,
      analyze: <Search className="h-4 w-4" />,
      build: <Hammer className="h-4 w-4" />,
      test: <TestTube className="h-4 w-4" />,
      deploy: <Rocket className="h-4 w-4" />,
      error: <XCircle className="h-4 w-4" />,
      success: <CheckCircle className="h-4 w-4" />,
    };
    return icons[node.type] || <Clock className="h-4 w-4" />;
  };

  const getStatusColor = (status: PipelineNode['status']) => {
    switch (status) {
      case 'completed':
        return 'text-green-500 bg-green-500/10 border-green-500/30';
      case 'failed':
        return 'text-red-500 bg-red-500/10 border-red-500/30';
      case 'running':
        return 'text-blue-500 bg-blue-500/10 border-blue-500/30';
      case 'skipped':
        return 'text-gray-400 bg-gray-400/10 border-gray-400/30';
      default:
        return 'text-gray-500 bg-gray-500/10 border-gray-500/30';
    }
  };

  const getTypeColor = (type: PipelineNode['type']) => {
    const colors: Record<string, string> = {
      clone: 'bg-purple-500/10 text-purple-600 border-purple-500/30',
      analyze: 'bg-cyan-500/10 text-cyan-600 border-cyan-500/30',
      build: 'bg-blue-500/10 text-blue-600 border-blue-500/30',
      test: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/30',
      deploy: 'bg-green-500/10 text-green-600 border-green-500/30',
      error: 'bg-red-500/10 text-red-600 border-red-500/30',
      success: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30',
    };
    return colors[type] || 'bg-gray-500/10 text-gray-600 border-gray-500/30';
  };

  const fetchPipeline = useCallback(async () => {
    if (!pipelineId) return;
    
    setIsLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/workflow/pipeline/${pipelineId}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token') || ''}`,
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        setPipeline(data);
        onPipelineUpdate?.(data);
        
        // Calculate progress
        const total = data.nodes.length;
        const completed = data.nodes.filter((n: PipelineNode) => 
          n.status === 'completed' || n.status === 'failed' || n.status === 'skipped'
        ).length;
        setProgress(total > 0 ? (completed / total) * 100 : 0);
      }
    } catch (error) {
      console.error('Failed to fetch pipeline:', error);
    } finally {
      setIsLoading(false);
    }
  }, [pipelineId, onPipelineUpdate]);

  // Fetch pipeline on mount and pipelineId change
  useEffect(() => {
    if (pipelineId) {
      fetchPipeline();
    }
  }, [pipelineId, fetchPipeline]);

  // Auto-refresh for running pipelines
  useEffect(() => {
    if (pipeline?.status === 'running') {
      const interval = setInterval(fetchPipeline, 2000);
      return () => clearInterval(interval);
    }
  }, [pipeline?.status, fetchPipeline]);

  const toggleNodeExpand = (nodeId: string) => {
    setExpandedNodes(prev => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  };

  const formatDuration = (ms?: number) => {
    if (!ms) return '-';
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  if (!pipelineId && !workflowId) {
    return (
      <Card className="h-full flex flex-col">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-primary" />
            <CardTitle className="text-sm">Live Pipeline</CardTitle>
          </div>
          <CardDescription className="text-xs">
            Real-time pipeline visualization
          </CardDescription>
        </CardHeader>
        <CardContent className="flex-1 flex items-center justify-center">
          <div className="text-center text-muted-foreground">
            <GitBranch className="h-12 w-12 mx-auto mb-3 opacity-30" />
            <p className="text-sm">No active pipeline</p>
            <p className="text-xs mt-1">Start a workflow to see live updates</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <motion.div
              animate={pipeline?.status === 'running' ? { rotate: 360 } : {}}
              transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
            >
              <GitBranch className="h-4 w-4 text-primary" />
            </motion.div>
            <CardTitle className="text-sm">
              {pipeline?.projectName || 'Pipeline'}
            </CardTitle>
            {pipeline?.status && (
              <Badge 
                variant="outline" 
                className={`text-xs ${
                  pipeline.status === 'completed' ? 'bg-green-500/10 text-green-600' :
                  pipeline.status === 'failed' ? 'bg-red-500/10 text-red-600' :
                  pipeline.status === 'running' ? 'bg-blue-500/10 text-blue-600' :
                  'bg-gray-500/10 text-gray-600'
                }`}
              >
                {pipeline.status}
              </Badge>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={fetchPipeline}
            disabled={isLoading}
          >
            <RefreshCw className={`h-3 w-3 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
        {pipeline?.status === 'running' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <Progress value={progress} className="h-1 mt-2" />
          </motion.div>
        )}
      </CardHeader>
      
      <CardContent className="flex-1 overflow-hidden p-2">
        <ScrollArea className="h-full">
          {/* Warnings */}
          {warnings.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-3"
            >
              <Card className="border-yellow-500/30 bg-yellow-500/5">
                <CardContent className="p-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-yellow-500 mt-0.5" />
                    <div className="flex-1">
                      <p className="text-xs font-medium text-yellow-600">
                        Potential Issues Detected
                      </p>
                      {warnings.map((w, i) => (
                        <p key={i} className="text-xs text-muted-foreground mt-1">
                          {w.step}: {w.message} ({w.occurrences} occurrences)
                        </p>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* Pipeline Nodes */}
          <div className="space-y-2">
            <AnimatePresence mode="popLayout">
              {pipeline?.nodes.map((node, idx) => (
                <motion.div
                  key={node.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{ delay: idx * 0.1 }}
                >
                  <Collapsible 
                    open={expandedNodes.has(node.id)}
                    onOpenChange={() => toggleNodeExpand(node.id)}
                  >
                    <div className="relative">
                      {/* Connector line */}
                      {idx > 0 && (
                        <motion.div 
                          className="absolute left-4 -top-2 w-0.5 h-2 bg-border"
                          initial={{ scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={{ delay: idx * 0.1 }}
                        />
                      )}
                      
                      {/* Node */}
                      <motion.div
                        className={`rounded-lg border p-3 ${getStatusColor(node.status)}`}
                        whileHover={{ scale: 1.01 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                      >
                        <CollapsibleTrigger className="w-full">
                          <div className="flex items-start gap-3">
                            {/* Status Icon */}
                            <motion.div
                              className={`mt-0.5 p-1.5 rounded-full ${getTypeColor(node.type)}`}
                              animate={node.status === 'running' ? {
                                scale: [1, 1.1, 1],
                                opacity: [1, 0.8, 1],
                              } : {}}
                              transition={{ duration: 1.5, repeat: Infinity }}
                            >
                              {node.status === 'running' ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : node.status === 'completed' ? (
                                <CheckCircle className="h-3 w-3" />
                              ) : node.status === 'failed' ? (
                                <XCircle className="h-3 w-3" />
                              ) : (
                                getNodeIcon(node)
                              )}
                            </motion.div>
                            
                            {/* Content */}
                            <div className="flex-1 text-left min-w-0">
                              <div className="flex items-center gap-2">
                                <Badge 
                                  variant="outline" 
                                  className={`text-xs capitalize ${getTypeColor(node.type)}`}
                                >
                                  {node.type}
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                  {formatDuration(node.duration)}
                                </span>
                              </div>
                              <p className="text-sm font-medium mt-1 truncate">
                                {node.label}
                              </p>
                              {node.errorMessage && (
                                <p className="text-xs text-red-500 mt-1 truncate">
                                  {node.errorMessage}
                                </p>
                              )}
                            </div>

                            {/* Expand indicator */}
                            <div className="flex items-center">
                              {expandedNodes.has(node.id) ? (
                                <ChevronUp className="h-4 w-4 text-muted-foreground" />
                              ) : (
                                <ChevronDown className="h-4 w-4 text-muted-foreground" />
                              )}
                            </div>
                          </div>
                        </CollapsibleTrigger>

                        <CollapsibleContent>
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            className="mt-3 pt-3 border-t border-border/50"
                          >
                            {/* Input */}
                            {node.input && Object.keys(node.input).length > 0 && (
                              <div className="mb-2">
                                <p className="text-xs font-medium mb-1">Input:</p>
                                <pre className="text-xs bg-background/50 p-2 rounded overflow-x-auto">
                                  {JSON.stringify(node.input, null, 2)}
                                </pre>
                              </div>
                            )}
                            
                            {/* Output */}
                            {node.output && Object.keys(node.output).length > 0 && (
                              <div className="mb-2">
                                <p className="text-xs font-medium mb-1">Output:</p>
                                <pre className="text-xs bg-background/50 p-2 rounded overflow-x-auto">
                                  {JSON.stringify(node.output, null, 2)}
                                </pre>
                              </div>
                            )}

                            {/* Error details */}
                            {node.errorMessage && (
                              <div className="mb-2">
                                <p className="text-xs font-medium mb-1 text-red-500">Error:</p>
                                <pre className="text-xs bg-red-500/5 p-2 rounded text-red-600 overflow-x-auto">
                                  {node.errorMessage}
                                </pre>
                              </div>
                            )}

                            {/* Timing */}
                            <div className="flex gap-4 text-xs text-muted-foreground">
                              {node.startTime && (
                                <span>Started: {new Date(node.startTime).toLocaleTimeString()}</span>
                              )}
                              {node.endTime && (
                                <span>Ended: {new Date(node.endTime).toLocaleTimeString()}</span>
                              )}
                            </div>
                          </motion.div>
                        </CollapsibleContent>
                      </motion.div>

                      {/* Connector line */}
                      {idx < (pipeline?.nodes.length || 0) - 1 && (
                        <motion.div 
                          className="absolute left-4 -bottom-2 w-0.5 h-2 bg-border"
                          initial={{ scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={{ delay: idx * 0.1 + 0.05 }}
                        />
                      )}
                    </div>
                  </Collapsible>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          {/* Error count */}
          {pipeline && pipeline.errorCount > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mt-4 p-2 rounded-lg bg-red-500/5 border border-red-500/20"
            >
              <div className="flex items-center gap-2 text-red-600">
                <AlertCircle className="h-4 w-4" />
                <span className="text-xs font-medium">
                  {pipeline.errorCount} error(s) recorded
                </span>
              </div>
            </motion.div>
          )}

          {/* Empty state */}
          {pipeline?.nodes.length === 0 && (
            <div className="flex flex-col items-center justify-center h-32 text-center">
              <Loader2 className="h-8 w-8 text-muted-foreground mb-2 animate-spin" />
              <p className="text-xs text-muted-foreground">
                Waiting for pipeline to start...
              </p>
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
};

export default LivePipeline;
