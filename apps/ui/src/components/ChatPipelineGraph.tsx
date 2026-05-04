import { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GitBranch, CheckCircle, XCircle, Clock, AlertCircle, RefreshCw, Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

interface PipelineNode {
  id: string;
  type: 'instruction' | 'build' | 'test' | 'deploy' | 'checkpoint';
  label: string;
  status: 'pending' | 'active' | 'completed' | 'failed';
  timestamp?: string;
  metadata?: Record<string, unknown>;
}

interface PipelineEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
}

interface PipelineData {
  nodes: PipelineNode[];
  edges: PipelineEdge[];
}

interface ChatPipelineGraphProps {
  messages?: Array<{ role: string; content: string; timestamp?: Date }>;
  activeTaskId?: string | null;
  sessionId?: string | null;
}

export const ChatPipelineGraph = ({ messages = [], activeTaskId, sessionId }: ChatPipelineGraphProps) => {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [pipelineData, setPipelineData] = useState<PipelineData>({ nodes: [], edges: [] });
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  const generatePipelineFromMessages = useCallback(() => {
    const nodes: PipelineNode[] = [];
    const edges: PipelineEdge[] = [];
    
    let nodeIndex = 0;
    let lastNodeId: string | null = null;

    messages.forEach((msg, idx) => {
      if (msg.role === 'user') {
        const content = msg.content.toLowerCase();
        
        if (content.includes('build') || content.includes('deploy') || content.includes('test')) {
          const nodeId = `instruction-${nodeIndex}`;
          let type: PipelineNode['type'] = 'instruction';
          
          if (content.includes('build')) type = 'build';
          else if (content.includes('test')) type = 'test';
          else if (content.includes('deploy')) type = 'deploy';
          
          nodes.push({
            id: nodeId,
            type,
            label: msg.content.slice(0, 50) + (msg.content.length > 50 ? '...' : ''),
            status: idx === messages.length - 1 ? 'active' : 'completed',
            timestamp: msg.timestamp?.toISOString(),
          });
          
          if (lastNodeId) {
            edges.push({
              id: `edge-${nodeIndex}`,
              source: lastNodeId,
              target: nodeId,
              label: 'triggers',
            });
          }
          
          lastNodeId = nodeId;
          nodeIndex++;
        }
      } else if (msg.role === 'assistant') {
        const content = msg.content.toLowerCase();
        
        if (content.includes('queued') || content.includes('triggered') || content.includes('success') || content.includes('failed')) {
          const nodeId = `checkpoint-${nodeIndex}`;
          let status: PipelineNode['status'] = 'pending';
          
          if (content.includes('success') || content.includes('queued')) status = 'completed';
          else if (content.includes('failed') || content.includes('error')) status = 'failed';
          else if (content.includes('running') || content.includes('executing')) status = 'active';
          
          nodes.push({
            id: nodeId,
            type: 'checkpoint',
            label: content.includes('success') ? 'Success' : 
                   content.includes('failed') ? 'Failed' : 
                   content.includes('queued') ? 'Queued' : 'Processing',
            status,
            timestamp: msg.timestamp?.toISOString(),
          });
          
          if (lastNodeId) {
            edges.push({
              id: `edge-${nodeIndex}`,
              source: lastNodeId,
              target: nodeId,
              label: 'result',
            });
          }
          
          lastNodeId = nodeId;
          nodeIndex++;
        }
      }
    });

    return { nodes, edges };
  }, [messages]);

  const fetchGraphFromBackend = useCallback(async () => {
    if (!activeTaskId && !sessionId) return;

    setIsLoading(true);
    try {
      if (sessionId) {
        const token = localStorage.getItem('token') || '';
        const response = await axios.get(`${API_BASE_URL}/chat/sessions/${sessionId}/graph`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.data?.nodes?.length > 0) {
          const sessionGraph = response.data;
          setPipelineData({
            nodes: sessionGraph.nodes.map((n: any) => ({
              id: n.id,
              type: n.type as PipelineNode['type'],
              label: n.label,
              status: n.status as PipelineNode['status'],
              timestamp: n.metadata?.updatedAt,
              metadata: n.metadata,
            })),
            edges: sessionGraph.edges.map((e: any) => ({
              id: e.id,
              source: e.source,
              target: e.target,
              label: e.label,
            })),
          });
          setLastRefresh(new Date());
          return;
        }
      }
      if (activeTaskId) {
        const response = await axios.get(`${API_BASE_URL}/graph/pipeline/${activeTaskId}`);
        if (response.data?.nodes) {
          setPipelineData(response.data);
          setLastRefresh(new Date());
        }
      }
    } catch {
      const localPipeline = generatePipelineFromMessages();
      setPipelineData(localPipeline);
    } finally {
      setIsLoading(false);
    }
  }, [activeTaskId, sessionId, generatePipelineFromMessages]);

  useEffect(() => {
    const localPipeline = generatePipelineFromMessages();
    setPipelineData(localPipeline);
  }, [generatePipelineFromMessages]);

  useEffect(() => {
    if (activeTaskId || sessionId) {
      fetchGraphFromBackend();
    }
  }, [activeTaskId, sessionId, fetchGraphFromBackend]);

  const getNodeIcon = (node: PipelineNode) => {
    switch (node.status) {
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'failed':
        return <XCircle className="h-4 w-4 text-red-500" />;
      case 'active':
        return <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />;
      default:
        return <Clock className="h-4 w-4 text-gray-400" />;
    }
  };

  const getNodeColor = (node: PipelineNode) => {
    switch (node.type) {
      case 'build':
        return 'border-blue-500/30 bg-blue-500/10';
      case 'test':
        return 'border-purple-500/30 bg-purple-500/10';
      case 'deploy':
        return 'border-green-500/30 bg-green-500/10';
      case 'checkpoint':
        return node.status === 'failed' ? 'border-red-500/30 bg-red-500/10' : 'border-gray-500/30 bg-gray-500/10';
      default:
        return 'border-gray-500/30 bg-gray-500/10';
    }
  };

  const getTypeBadge = (type: PipelineNode['type']) => {
    switch (type) {
      case 'build':
        return <Badge variant="outline" className="text-xs bg-blue-500/10 text-blue-600 border-blue-500/30">Build</Badge>;
      case 'test':
        return <Badge variant="outline" className="text-xs bg-purple-500/10 text-purple-600 border-purple-500/30">Test</Badge>;
      case 'deploy':
        return <Badge variant="outline" className="text-xs bg-green-500/10 text-green-600 border-green-500/30">Deploy</Badge>;
      case 'checkpoint':
        return <Badge variant="outline" className="text-xs">Checkpoint</Badge>;
      default:
        return <Badge variant="outline" className="text-xs">Instruction</Badge>;
    }
  };

  const hasNodes = pipelineData.nodes.length > 0;

  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-primary" />
            <CardTitle className="text-sm">Pipeline Graph</CardTitle>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={fetchGraphFromBackend}
            disabled={isLoading}
          >
            <RefreshCw className={`h-3 w-3 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
        <CardDescription className="text-xs">
          Current chat-based pipeline
        </CardDescription>
      </CardHeader>
      <CardContent className="flex-1 p-2">
        <ScrollArea className="h-full">
          {!hasNodes ? (
            <div className="flex flex-col items-center justify-center h-32 text-center">
              <AlertCircle className="h-8 w-8 text-muted-foreground mb-2" />
              <p className="text-xs text-muted-foreground">
                No pipeline instructions yet.
                <br />
                Start a conversation to build your pipeline.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <AnimatePresence>
                {pipelineData.nodes.map((node, idx) => (
                  <motion.div
                    key={node.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={{ delay: idx * 0.05 }}
                  >
                    <div className="relative">
                      {idx > 0 && (
                        <div className="absolute left-4 -top-2 w-0.5 h-2 bg-border" />
                      )}
                      <div className={`p-2 rounded-lg border ${getNodeColor(node)}`}>
                        <div className="flex items-start gap-2">
                          {getNodeIcon(node)}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1 mb-1">
                              {getTypeBadge(node.type)}
                            </div>
                            <p className="text-xs truncate">{node.label}</p>
                            {node.timestamp && (
                              <p className="text-xs text-muted-foreground mt-1">
                                {new Date(node.timestamp).toLocaleTimeString()}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                      {idx < pipelineData.nodes.length - 1 && (
                        <div className="absolute left-4 -bottom-2 w-0.5 h-2 bg-border" />
                      )}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </ScrollArea>
        {lastRefresh && (
          <div className="text-xs text-muted-foreground text-center mt-2">
            Updated: {lastRefresh.toLocaleTimeString()}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
