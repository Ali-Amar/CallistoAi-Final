import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';
import { Cpu, Brain, GitBranch, CheckCircle, XCircle, RefreshCw, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';

interface ExecutionPath {
  id: string;
  instruction: string;
  status: 'success' | 'failed' | 'pending' | 'replaying';
  executionTime?: number;
  confidence?: number;
}

const executionPaths: ExecutionPath[] = [
  { id: '1', instruction: 'Install dependencies', status: 'success', executionTime: 45, confidence: 95 },
  { id: '2', instruction: 'Run linter', status: 'success', executionTime: 12, confidence: 92 },
  { id: '3', instruction: 'Execute unit tests', status: 'failed', executionTime: 8, confidence: 45 },
  { id: '4', instruction: 'Build production bundle', status: 'pending', confidence: 60 },
];

export default function RehabilitateAgentDemo() {
  const [phase, setPhase] = useState<'execution' | 'analysis' | 'rewrite' | 'replay'>('execution');
  const [paths, setPaths] = useState<ExecutionPath[]>(executionPaths.map(p => ({ ...p })));
  const [blacklistedPaths, setBlacklistedPaths] = useState<string[]>([]);
  const [rewrittenInstructions, setRewrittenInstructions] = useState<string[]>([]);
  const [mcpToolCalls, setMcpToolCalls] = useState<string[]>([]);

  useEffect(() => {
    if (phase === 'execution') {
      let index = 0;
      const interval = setInterval(() => {
        if (index < paths.length - 1) {
          setPaths(prev => prev.map((p, i) => 
            i === index ? { ...p, status: p.status === 'pending' ? p.status : p.status } : p
          ));
          index++;
        } else {
          clearInterval(interval);
          setTimeout(() => {
            setPhase('analysis');
            setMcpToolCalls(['getInstructionGraph()', 'analyzeExecutionPath(3)']);
          }, 1000);
        }
      }, 1000);
      return () => clearInterval(interval);
    }

    if (phase === 'analysis') {
      setTimeout(() => {
        setBlacklistedPaths(['Execute unit tests (old config)']);
        setMcpToolCalls(prev => [...prev, 'blacklistPath(3, "Invalid test config")']);
        setPhase('rewrite');
      }, 2000);
    }

    if (phase === 'rewrite') {
      setTimeout(() => {
        const newInstruction = 'Execute unit tests with updated Jest config';
        setRewrittenInstructions([newInstruction]);
        setPaths(prev => prev.map(p => 
          p.id === '3' ? { ...p, instruction: newInstruction, status: 'pending', confidence: 85 } : p
        ));
        setMcpToolCalls(prev => [...prev, 'rewriteInstruction(3, "Execute unit tests with updated Jest config")']);
        setPhase('replay');
      }, 2000);
    }

    if (phase === 'replay') {
      setTimeout(() => {
        setPaths(prev => prev.map(p => 
          p.id === '3' ? { ...p, status: 'replaying' } : p
        ));
        setMcpToolCalls(prev => [...prev, 'replaySuccessfulPath(1,2)', 'executeInstruction(3)']);
        
        setTimeout(() => {
          setPaths(prev => prev.map(p => 
            p.id === '3' ? { ...p, status: 'success', executionTime: 15, confidence: 95 } : p
          ));
          
          setTimeout(() => {
            setPaths(executionPaths.map(p => ({ ...p })));
            setBlacklistedPaths([]);
            setRewrittenInstructions([]);
            setMcpToolCalls([]);
            setPhase('execution');
          }, 3000);
        }, 2000);
      }, 1500);
    }
  }, [phase]);

  return (
    <div className="h-full w-full bg-gradient-to-br from-slate-950 via-red-950/20 to-slate-950 p-8">
      <div className="max-w-7xl mx-auto h-full flex flex-col">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-lg bg-red-500/20 flex items-center justify-center">
              <Cpu className="h-6 w-6 text-red-400" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-white">Rehabilitate Agent</h2>
              <p className="text-sm text-slate-400">Self-improving via 6 MCP tools</p>
            </div>
          </div>
          <Badge variant="outline" className="text-red-400 border-red-400">
            {phase === 'execution' && 'Executing'}
            {phase === 'analysis' && 'Analyzing Failure'}
            {phase === 'rewrite' && 'Rewriting Graph'}
            {phase === 'replay' && 'Replaying'}
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-6 flex-1">
          <Card className="bg-slate-900/50 border-slate-700">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <GitBranch className="h-5 w-5 text-red-400" />
                Instruction Graph
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {paths.map((path, i) => (
                <motion.div
                  key={path.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className={`p-4 rounded-lg border ${
                    path.status === 'success'
                      ? 'bg-green-500/10 border-green-500/30'
                      : path.status === 'failed'
                      ? 'bg-red-500/10 border-red-500/30'
                      : path.status === 'replaying'
                      ? 'bg-yellow-500/10 border-yellow-500/30'
                      : 'bg-slate-800/30 border-slate-700/30'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {path.status === 'success' && <CheckCircle className="h-5 w-5 text-green-400" />}
                      {path.status === 'failed' && <XCircle className="h-5 w-5 text-red-400" />}
                      {path.status === 'replaying' && <RefreshCw className="h-5 w-5 text-yellow-400 animate-spin" />}
                      {path.status === 'pending' && <div className="h-5 w-5 rounded-full border-2 border-slate-600" />}
                      <div>
                        <div className={`font-semibold ${
                          path.status === 'success' ? 'text-green-300' :
                          path.status === 'failed' ? 'text-red-300' :
                          path.status === 'replaying' ? 'text-yellow-300' :
                          'text-slate-400'
                        }`}>
                          {path.instruction}
                        </div>
                        {path.executionTime && (
                          <div className="text-xs text-slate-400 mt-1">
                            {path.executionTime}s • Confidence: {path.confidence}%
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card className="bg-slate-900/50 border-slate-700">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <Brain className="h-5 w-5 text-cyan-400" />
                  MCP Tool Calls
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 max-h-[200px] overflow-y-auto font-mono text-xs">
                <AnimatePresence>
                  {mcpToolCalls.map((call, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-start gap-2 p-2 rounded bg-cyan-500/10 border border-cyan-500/30"
                    >
                      <span className="text-cyan-400">→</span>
                      <span className="text-slate-300">{call}</span>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </CardContent>
            </Card>

            <AnimatePresence>
              {blacklistedPaths.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  <Card className="bg-red-900/20 border-red-500/30">
                    <CardHeader>
                      <CardTitle className="text-white flex items-center gap-2 text-sm">
                        <XCircle className="h-4 w-4 text-red-400" />
                        Blacklisted Paths
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-1">
                      {blacklistedPaths.map((path, i) => (
                        <div key={i} className="text-xs text-red-300 font-mono p-2 rounded bg-red-500/10">
                          {path}
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {rewrittenInstructions.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  <Card className="bg-green-900/20 border-green-500/30">
                    <CardHeader>
                      <CardTitle className="text-white flex items-center gap-2 text-sm">
                        <TrendingUp className="h-4 w-4 text-green-400" />
                        Rewritten Instructions
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-1">
                      {rewrittenInstructions.map((instruction, i) => (
                        <div key={i} className="text-xs text-green-300 font-mono p-2 rounded bg-green-500/10">
                          {instruction}
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>

            <Card className="bg-gradient-to-br from-red-900/20 to-purple-900/20 border-red-500/30">
              <CardContent className="p-4">
                <div className="text-xs text-slate-300 space-y-2">
                  <div className="font-semibold text-red-400 mb-2">6 MCP Tools:</div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex items-center gap-1">
                      <CheckCircle className="h-3 w-3 text-green-400" />
                      <span>getInstructionGraph</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <CheckCircle className="h-3 w-3 text-green-400" />
                      <span>blacklistPath</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <CheckCircle className="h-3 w-3 text-green-400" />
                      <span>rewriteInstruction</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <CheckCircle className="h-3 w-3 text-green-400" />
                      <span>replayPath</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <CheckCircle className="h-3 w-3 text-green-400" />
                      <span>analyzeExecution</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <CheckCircle className="h-3 w-3 text-green-400" />
                      <span>optimizePath</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
