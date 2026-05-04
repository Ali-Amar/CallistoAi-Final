import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';
import { ScanSearch, FileCode, CheckCircle, Loader2, Sparkles, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Progress } from '../ui/progress';

interface ArchitectureSignal {
  architecture: string;
  score: number;
  signals: string[];
}

const architectureTypes: ArchitectureSignal[] = [
  { architecture: 'Microservices', score: 42, signals: ['Multiple Dockerfiles', 'K8s manifests', '3 package.json files'] },
  { architecture: 'Event-Driven', score: 28, signals: ['kafkajs dependency', 'Event handlers'] },
  { architecture: 'Serverless', score: 15, signals: ['function.json detected'] },
  { architecture: 'Monolithic', score: 8, signals: ['Single entry point'] },
  { architecture: 'Layered', score: 7, signals: ['Layered directory structure'] }
];

export default function ArchitectureDetectionDemo() {
  const [phase, setPhase] = useState<'scanning' | 'scoring' | 'llm' | 'complete'>('scanning');
  const [scannedSignals, setScannedSignals] = useState<string[]>([]);
  const [sortedArchitectures, setSortedArchitectures] = useState<ArchitectureSignal[]>([]);
  const [llmReasoning, setLlmReasoning] = useState('');
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (phase === 'scanning') {
      const signals = [
        'Found docker-compose.yml',
        'Detected 3 Dockerfile instances',
        'Found package.json in /api',
        'Found package.json in /worker',
        'Found package.json in /ui',
        'Detected kafkajs in dependencies',
        'Found kubernetes/ directory',
        'Detected function.json'
      ];

      let index = 0;
      const interval = setInterval(() => {
        if (index < signals.length) {
          setScannedSignals(prev => [...prev, signals[index]]);
          setProgress((index + 1) / signals.length * 33);
          index++;
        } else {
          clearInterval(interval);
          setPhase('scoring');
        }
      }, 400);
      return () => clearInterval(interval);
    }

    if (phase === 'scoring') {
      let index = 0;
      const interval = setInterval(() => {
        if (index < architectureTypes.length) {
          setSortedArchitectures(prev => [...prev, architectureTypes[index]]);
          setProgress(33 + ((index + 1) / architectureTypes.length * 33));
          index++;
        } else {
          clearInterval(interval);
          setTimeout(() => setPhase('llm'), 500);
        }
      }, 600);
      return () => clearInterval(interval);
    }

    if (phase === 'llm') {
      const reasoning = 'Primary architecture detected as Microservices based on multiple Dockerfiles, Kubernetes manifests, and separate service directories. Event-driven patterns present with Kafka integration. Recommended CI/CD: Build each service independently → Push to registry → K8s rolling deployment with Helm.';
      
      let charIndex = 0;
      const interval = setInterval(() => {
        if (charIndex < reasoning.length) {
          setLlmReasoning(reasoning.slice(0, charIndex + 1));
          setProgress(66 + (charIndex / reasoning.length * 34));
          charIndex += 3;
        } else {
          clearInterval(interval);
          setPhase('complete');
          setTimeout(() => {
            setScannedSignals([]);
            setSortedArchitectures([]);
            setLlmReasoning('');
            setProgress(0);
            setPhase('scanning');
          }, 3000);
        }
      }, 30);
      return () => clearInterval(interval);
    }
  }, [phase]);

  return (
    <div className="h-full w-full bg-gradient-to-br from-slate-950 via-cyan-950/20 to-slate-950 p-8">
      <div className="max-w-7xl mx-auto h-full flex flex-col">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-lg bg-cyan-500/20 flex items-center justify-center">
              <ScanSearch className="h-6 w-6 text-cyan-400" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-white">Architecture Detection</h2>
              <p className="text-sm text-slate-400">Max-heap scoring → LLM confirmation</p>
            </div>
          </div>
          <Badge variant="outline" className="text-cyan-400 border-cyan-400">
            {phase === 'scanning' && 'Scanning Signals'}
            {phase === 'scoring' && 'Scoring Architectures'}
            {phase === 'llm' && 'LLM Reasoning'}
            {phase === 'complete' && 'Complete'}
          </Badge>
        </div>

        <Progress value={progress} className="mb-6" />

        <div className="grid grid-cols-2 gap-6 flex-1">
          <Card className="bg-slate-900/50 border-slate-700">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <FileCode className="h-5 w-5 text-cyan-400" />
                Detected Signals
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[500px] overflow-y-auto">
              {scannedSignals.map((signal, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-center gap-3 p-3 rounded-lg bg-slate-800/50 border border-slate-700/50"
                >
                  <CheckCircle className="h-4 w-4 text-green-400" />
                  <div className="text-sm text-slate-300">{signal}</div>
                </motion.div>
              ))}
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card className="bg-slate-900/50 border-slate-700">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-cyan-400" />
                  Architecture Scores (Max-Heap)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <AnimatePresence>
                  {sortedArchitectures.map((arch, i) => (
                    <motion.div
                      key={arch.architecture}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ delay: i * 0.1 }}
                      className={`p-4 rounded-lg border ${
                        i === 0 
                          ? 'bg-cyan-500/20 border-cyan-500/50' 
                          : 'bg-slate-800/50 border-slate-700/50'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          {i === 0 && <Sparkles className="h-4 w-4 text-cyan-400" />}
                          <div className={`font-semibold ${i === 0 ? 'text-cyan-400' : 'text-slate-300'}`}>
                            {arch.architecture}
                          </div>
                        </div>
                        <Badge variant={i === 0 ? 'default' : 'outline'} className={i === 0 ? 'bg-cyan-500' : ''}>
                          Score: {arch.score}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {arch.signals.map((signal, j) => (
                          <Badge key={j} variant="outline" className="text-xs text-slate-400 border-slate-600">
                            {signal}
                          </Badge>
                        ))}
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </CardContent>
            </Card>

            <AnimatePresence>
              {llmReasoning && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  <Card className="bg-purple-900/20 border-purple-500/30">
                    <CardHeader>
                      <CardTitle className="text-white flex items-center gap-2">
                        <Sparkles className="h-5 w-5 text-purple-400" />
                        LLM Reasoning
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="p-4 rounded-lg bg-purple-500/10 border border-purple-500/30">
                        <div className="text-sm text-slate-300 leading-relaxed">
                          {llmReasoning}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
