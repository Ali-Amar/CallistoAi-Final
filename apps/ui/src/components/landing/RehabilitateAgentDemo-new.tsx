import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';
import { Cpu, PlayCircle, XCircle, CheckCircle2, AlertTriangle, Loader2, Wrench } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { ScrollArea } from '../ui/scroll-area';

interface InstructionNode {
  id: number;
  label: string;
  status: 'pending' | 'running' | 'success' | 'failed' | 'replaying';
}

interface MCPTool {
  name: string;
  executed: boolean;
}

const instructions: InstructionNode[] = [
  { id: 1, label: 'Initialize project', status: 'pending' },
  { id: 2, label: 'Install dependencies', status: 'pending' },
  { id: 3, label: 'Run tests (old config)', status: 'pending' },
  { id: 4, label: 'Build production', status: 'pending' }
];

const mcpTools: MCPTool[] = [
  { name: 'getInstructionGraph', executed: false },
  { name: 'blacklistPath', executed: false },
  { name: 'rewriteInstruction', executed: false },
  { name: 'validateExecution', executed: false },
  { name: 'replayPath', executed: false },
  { name: 'updateConfidence', executed: false }
];

export default function RehabilitateAgentDemo() {
  const [phase, setPhase] = useState<'execution' | 'analysis' | 'rewrite' | 'replay' | 'complete'>('execution');
  const [nodes, setNodes] = useState<InstructionNode[]>(instructions.map(n => ({ ...n })));
  const [tools, setTools] = useState<MCPTool[]>(mcpTools.map(t => ({ ...t })));
  const [blacklistedPaths, setBlacklistedPaths] = useState<string[]>([]);
  const [rewrittenInstructions, setRewrittenInstructions] = useState<string[]>([]);
  const [confidence, setConfidence] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);

  useEffect(() => {
    if (phase === 'execution') {
      let index = 0;
      const interval = setInterval(() => {
        if (index < nodes.length) {
          setNodes(prev => prev.map((n, i) => i === index ? { ...n, status: 'running' } : n));
          setLogs(prev => [...prev, `Executing: ${nodes[index].label}`]);

          setTimeout(() => {
            const failed = index === 2;
            setNodes(prev => prev.map((n, i) => 
              i === index ? { ...n, status: failed ? 'failed' : 'success' } : n
            ));
            setLogs(prev => [...prev, `${failed ? '❌ Failed' : '✓ Success'}: ${nodes[index].label}`]);

            if (failed) {
              clearInterval(interval);
              setTimeout(() => setPhase('analysis'), 800);
            } else {
              index++;
            }
          }, 600);
        }
      }, 1200);
      return () => clearInterval(interval);
    }

    if (phase === 'analysis') {
      setTools(prev => prev.map((t, i) => i <= 1 ? { ...t, executed: true } : t));
      setLogs(prev => [...prev, 'MCP: getInstructionGraph()', 'MCP: blacklistPath(3)']);
      setTimeout(() => {
        setBlacklistedPaths(['Run tests (old config)']);
        setPhase('rewrite');
      }, 1500);
    }

    if (phase === 'rewrite') {
      setTools(prev => prev.map((t, i) => i <= 3 ? { ...t, executed: true } : t));
      setLogs(prev => [...prev, 'MCP: rewriteInstruction(3)', 'MCP: validateExecution()']);
      setTimeout(() => {
        setRewrittenInstructions(['Run tests (with new jest.config.js)']);
        setConfidence(78);
        setPhase('replay');
      }, 1800);
    }

    if (phase === 'replay') {
      setTools(prev => prev.map(t => ({ ...t, executed: true })));
      setLogs(prev => [...prev, 'MCP: replayPath(3)', 'MCP: updateConfidence(78)']);
      setNodes(prev => prev.map((n, i) => i === 2 ? { ...n, status: 'replaying' } : n));

      setTimeout(() => {
        setNodes(prev => prev.map((n, i) => i === 2 ? { ...n, status: 'success' } : n));
        setLogs(prev => [...prev, '✓ Replay successful']);
        setConfidence(92);
        setPhase('complete');

        setTimeout(() => {
          setNodes(instructions.map(n => ({ ...n })));
          setTools(mcpTools.map(t => ({ ...t })));
          setBlacklistedPaths([]);
          setRewrittenInstructions([]);
          setConfidence(0);
          setLogs([]);
          setPhase('execution');
        }, 3000);
      }, 2000);
    }
  }, [phase]);

  return (
    <div className="h-full w-full bg-gradient-to-br from-background via-red-950/10 to-background p-6">
      <div className="max-w-7xl mx-auto h-full flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-red-500/20 border border-red-500/30 flex items-center justify-center">
              <Cpu className="h-5 w-5 text-red-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">Rehabilitate Agent</h2>
              <p className="text-xs text-muted-foreground">Self-rewriting instruction graph via 6 MCP tools</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-red-400">
              {phase === 'execution' && 'Executing'}
              {phase === 'analysis' && 'Analyzing Failure'}
              {phase === 'rewrite' && 'Rewriting'}
              {phase === 'replay' && 'Replaying'}
              {phase === 'complete' && 'Self-Improved'}
            </Badge>
            {confidence > 0 && (
              <Badge className="bg-purple-500">{confidence}% Confidence</Badge>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 flex-1">
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <PlayCircle className="h-4 w-4" />
                Instruction Graph
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {nodes.map((node) => (
                <motion.div
                  key={node.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className={`p-3 rounded-lg border ${
                    node.status === 'pending' ? 'bg-card border-border' :
                    node.status === 'running' ? 'bg-blue-500/10 border-blue-500/30' :
                    node.status === 'success' ? 'bg-green-500/10 border-green-500/30' :
                    node.status === 'failed' ? 'bg-red-500/10 border-red-500/30' :
                    'bg-purple-500/10 border-purple-500/30'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {node.status === 'pending' && <div className="h-4 w-4 rounded-full border-2 border-muted" />}
                    {node.status === 'running' && <Loader2 className="h-4 w-4 animate-spin text-blue-400" />}
                    {node.status === 'success' && <CheckCircle2 className="h-4 w-4 text-green-400" />}
                    {node.status === 'failed' && <XCircle className="h-4 w-4 text-red-400" />}
                    {node.status === 'replaying' && <PlayCircle className="h-4 w-4 text-purple-400 animate-pulse" />}
                    <span className={`text-sm ${
                      node.status === 'failed' ? 'line-through text-muted-foreground' : 'text-foreground'
                    }`}>
                      {node.label}
                    </span>
                  </div>
                </motion.div>
              ))}
            </CardContent>
          </Card>

          <div className="space-y-3">
            {blacklistedPaths.length > 0 && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <Card className="border-red-500/30 bg-red-500/10">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs flex items-center gap-2">
                      <AlertTriangle className="h-3 w-3 text-red-400" />
                      Blacklisted Paths
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-1">
                    {blacklistedPaths.map((path, i) => (
                      <div key={i} className="text-xs text-foreground p-2 rounded bg-red-500/20">
                        {path}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {rewrittenInstructions.length > 0 && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <Card className="border-green-500/30 bg-green-500/10">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs flex items-center gap-2">
                      <CheckCircle2 className="h-3 w-3 text-green-400" />
                      Rewritten Instructions
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-1">
                    {rewrittenInstructions.map((instruction, i) => (
                      <div key={i} className="text-xs text-foreground p-2 rounded bg-green-500/20">
                        {instruction}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </motion.div>
            )}

            <Card className="border-border">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs flex items-center gap-2">
                  <Wrench className="h-3 w-3" />
                  MCP Tools ({tools.filter(t => t.executed).length}/6)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1">
                {tools.map((tool, i) => (
                  <motion.div
                    key={tool.name}
                    initial={{ opacity: 0.5 }}
                    animate={{ opacity: tool.executed ? 1 : 0.5 }}
                    className="flex items-center gap-2 text-xs"
                  >
                    {tool.executed ? (
                      <CheckCircle2 className="h-3 w-3 text-green-400" />
                    ) : (
                      <div className="h-3 w-3 rounded-full border border-muted" />
                    )}
                    <span className={tool.executed ? 'text-foreground' : 'text-muted-foreground'}>
                      {tool.name}
                    </span>
                  </motion.div>
                ))}
              </CardContent>
            </Card>
          </div>

          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Cpu className="h-4 w-4" />
                Execution Log
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[320px]">
                <div className="space-y-1 font-mono text-xs">
                  <AnimatePresence>
                    {logs.map((log, i) => (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="text-muted-foreground"
                      >
                        {log}
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
