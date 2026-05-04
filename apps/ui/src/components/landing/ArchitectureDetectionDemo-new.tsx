import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';
import { ScanSearch, Wrench, TrendingUp, Sparkles, CheckCircle2, Loader2, BarChart3 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';

interface Architecture {
  name: string;
  score: number;
  signals: string[];
  category: string;
  color: string;
}

const architectures: Architecture[] = [
  { name: 'Microservices', score: 42, signals: ['Multiple Dockerfiles', 'K8s manifests', '3 services'], category: 'Distributed', color: 'text-blue-500' },
  { name: 'Event-Driven', score: 28, signals: ['kafkajs', 'Event handlers'], category: 'Async', color: 'text-purple-500' },
  { name: 'Serverless', score: 15, signals: ['function.json'], category: 'Cloud', color: 'text-cyan-500' },
  { name: 'Layered', score: 12, signals: ['MVC structure'], category: 'Monolithic', color: 'text-green-500' },
  { name: 'Hexagonal', score: 8, signals: ['Ports/Adapters'], category: 'Domain', color: 'text-orange-500' }
];

export default function ArchitectureDetectionDemo() {
  const [phase, setPhase] = useState<'scanning' | 'scoring' | 'llm' | 'complete'>('scanning');
  const [visibleArchs, setVisibleArchs] = useState<Architecture[]>([]);
  const [selectedArch, setSelectedArch] = useState<Architecture | null>(null);
  const [llmReasoning, setLlmReasoning] = useState('');
  const [activeTab, setActiveTab] = useState('ranked');

  useEffect(() => {
    if (phase === 'scanning') {
      const timer = setTimeout(() => setPhase('scoring'), 1500);
      return () => clearTimeout(timer);
    }

    if (phase === 'scoring') {
      let index = 0;
      const interval = setInterval(() => {
        if (index < architectures.length) {
          setVisibleArchs(prev => [...prev, architectures[index]]);
          index++;
        } else {
          clearInterval(interval);
          setSelectedArch(architectures[0]);
          setTimeout(() => setPhase('llm'), 800);
        }
      }, 400);
      return () => clearInterval(interval);
    }

    if (phase === 'llm') {
      const reasoning = 'Primary architecture: Microservices. Multiple service boundaries detected with independent deployment units. Recommend containerized CI/CD with service-level build pipelines.';
      let charIndex = 0;
      const interval = setInterval(() => {
        if (charIndex < reasoning.length) {
          setLlmReasoning(reasoning.slice(0, charIndex + 1));
          charIndex += 2;
        } else {
          clearInterval(interval);
          setPhase('complete');
          setTimeout(() => {
            setVisibleArchs([]);
            setSelectedArch(null);
            setLlmReasoning('');
            setPhase('scanning');
            setActiveTab('ranked');
          }, 3000);
        }
      }, 20);
      return () => clearInterval(interval);
    }
  }, [phase]);

  return (
    <div className="h-full w-full bg-gradient-to-br from-background via-cyan-950/10 to-background p-6">
      <div className="max-w-7xl mx-auto h-full flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center">
              <ScanSearch className="h-5 w-5 text-cyan-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">Architecture Detection</h2>
              <p className="text-xs text-muted-foreground">DSA (Max-Heap) + LLM reasoning for 19 patterns</p>
            </div>
          </div>
          <Badge variant="outline" className="text-cyan-400">
            {phase === 'scanning' && 'Scanning Signals'}
            {phase === 'scoring' && 'Scoring Architectures'}
            {phase === 'llm' && 'LLM Confirmation'}
            {phase === 'complete' && 'Complete'}
          </Badge>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
          <TabsList className="grid w-full grid-cols-2 mb-3">
            <TabsTrigger value="ranked" className="text-xs">
              <TrendingUp className="h-3 w-3 mr-1" />
              Ranked Scores
            </TabsTrigger>
            <TabsTrigger value="categories" className="text-xs">
              <BarChart3 className="h-3 w-3 mr-1" />
              By Category
            </TabsTrigger>
          </TabsList>

          <TabsContent value="ranked" className="flex-1 grid grid-cols-3 gap-4 mt-0">
            <div className="col-span-2 space-y-2">
              <AnimatePresence>
                {visibleArchs.map((arch, i) => (
                  <motion.div
                    key={arch.name}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.1 }}
                    onClick={() => setSelectedArch(arch)}
                    className="cursor-pointer"
                  >
                    <Card className={`border transition-all hover:shadow-lg ${
                      i === 0 ? 'border-cyan-500/50 bg-cyan-500/10' : 'border-border bg-card'
                    } ${selectedArch?.name === arch.name ? 'ring-2 ring-cyan-500' : ''}`}>
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            {i === 0 && <Sparkles className="h-4 w-4 text-cyan-400" />}
                            <span className={`font-semibold ${i === 0 ? 'text-cyan-400' : 'text-foreground'}`}>
                              {arch.name}
                            </span>
                            <Badge variant="outline" className="text-xs">{arch.category}</Badge>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className={`text-lg font-bold ${i === 0 ? 'text-cyan-400' : 'text-muted-foreground'}`}>
                              {arch.score}
                            </div>
                            <div className="text-xs text-muted-foreground">pts</div>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {arch.signals.map((signal, j) => (
                            <Badge key={j} variant="secondary" className="text-xs">
                              {signal}
                            </Badge>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            <div className="space-y-3">
              {phase === 'scoring' && !selectedArch && (
                <Card className="border-blue-500/30 bg-blue-500/10">
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-2 text-blue-400">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span className="text-sm">Building max-heap...</span>
                    </div>
                  </CardContent>
                </Card>
              )}

              {selectedArch && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                  <Card className="border-border">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <Wrench className="h-4 w-4" />
                        Selected Architecture
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <div className="text-lg font-bold text-cyan-400">{selectedArch.name}</div>
                      <div className="text-xs text-muted-foreground">Category: {selectedArch.category}</div>
                      <div className="flex items-center gap-2 text-sm">
                        <BarChart3 className="h-3 w-3" />
                        <span>Score: {selectedArch.score} / 50</span>
                      </div>
                      <div className="w-full bg-muted rounded-full h-2 mt-2">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${(selectedArch.score / 50) * 100}%` }}
                          className="bg-cyan-500 h-2 rounded-full"
                        />
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}

              {llmReasoning && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                  <Card className="border-purple-500/30 bg-purple-500/10">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-purple-400" />
                        LLM Reasoning
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-xs text-foreground leading-relaxed">{llmReasoning}</p>
                    </CardContent>
                  </Card>
                </motion.div>
              )}

              {phase === 'complete' && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <Card className="border-green-500/30 bg-green-500/10">
                    <CardContent className="pt-4">
                      <div className="flex items-center gap-2 text-green-400 text-xs">
                        <CheckCircle2 className="h-4 w-4" />
                        Analysis Complete
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="categories" className="flex-1 mt-0">
            <div className="grid grid-cols-4 gap-3 h-full">
              {['Distributed', 'Async', 'Cloud', 'Domain'].map(category => {
                const categoryArchs = visibleArchs.filter(a => a.category === category);
                return (
                  <Card key={category} className="border-border">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-xs font-semibold">{category}</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {categoryArchs.map(arch => (
                        <div key={arch.name} className="p-2 rounded bg-muted text-xs">
                          <div className="font-medium text-foreground">{arch.name}</div>
                          <div className="text-muted-foreground">{arch.score} pts</div>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
