import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';
import { Network, Database, ArrowRight, CheckCircle2, AlertTriangle, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';

interface GraphNode {
  id: string;
  name: string;
  x: number;
  y: number;
  dependencies: number;
  status: 'pending' | 'scanning' | 'complete' | 'cycle';
}

interface GraphEdge {
  from: string;
  to: string;
  type: 'normal' | 'cycle';
}

const nodes: GraphNode[] = [
  { id: '1', name: 'index.ts', x: 50, y: 20, dependencies: 3, status: 'pending' },
  { id: '2', name: 'auth.ts', x: 20, y: 50, dependencies: 2, status: 'pending' },
  { id: '3', name: 'database.ts', x: 50, y: 70, dependencies: 1, status: 'pending' },
  { id: '4', name: 'logger.ts', x: 80, y: 50, dependencies: 0, status: 'pending' },
  { id: '5', name: 'routes.ts', x: 30, y: 80, dependencies: 2, status: 'pending' },
  { id: '6', name: 'config.ts', x: 70, y: 80, dependencies: 1, status: 'pending' }
];

const edges: GraphEdge[] = [
  { from: '1', to: '2', type: 'normal' },
  { from: '1', to: '3', type: 'normal' },
  { from: '1', to: '4', type: 'normal' },
  { from: '2', to: '3', type: 'normal' },
  { from: '2', to: '5', type: 'cycle' },
  { from: '5', to: '2', type: 'cycle' },
  { from: '3', to: '6', type: 'normal' }
];

export default function CodeGraphScanDemo() {
  const [graphNodes, setGraphNodes] = useState<GraphNode[]>(nodes.map(n => ({ ...n })));
  const [visibleEdges, setVisibleEdges] = useState<GraphEdge[]>([]);
  const [currentNodeIndex, setCurrentNodeIndex] = useState(0);
  const [phase, setPhase] = useState<'building' | 'analyzing' | 'complete'>('building');
  const [stats, setStats] = useState({ nodes: 0, edges: 0, cycles: 0 });

  useEffect(() => {
    if (phase === 'building' && currentNodeIndex < nodes.length) {
      const timer = setTimeout(() => {
        setGraphNodes(prev => prev.map((n, i) => 
          i === currentNodeIndex ? { ...n, status: 'scanning' } : n
        ));

        setTimeout(() => {
          setGraphNodes(prev => prev.map((n, i) => 
            i === currentNodeIndex ? { ...n, status: 'complete' } : n
          ));
          
          const newEdges = edges.filter(e => 
            parseInt(e.from) <= currentNodeIndex + 1
          );
          setVisibleEdges(newEdges);
          setStats(prev => ({ ...prev, nodes: currentNodeIndex + 1, edges: newEdges.length }));
          setCurrentNodeIndex(prev => prev + 1);
        }, 500);
      }, 700);
      return () => clearTimeout(timer);
    }

    if (phase === 'building' && currentNodeIndex >= nodes.length) {
      setTimeout(() => {
        setPhase('analyzing');
        const cycleEdges = edges.filter(e => e.type === 'cycle');
        setStats(prev => ({ ...prev, cycles: cycleEdges.length / 2 }));
        setGraphNodes(prev => prev.map(n => {
          const hasCycle = cycleEdges.some(e => e.from === n.id || e.to === n.id);
          return hasCycle ? { ...n, status: 'cycle' } : n;
        }));
      }, 800);
    }

    if (phase === 'analyzing') {
      setTimeout(() => {
        setPhase('complete');
        setTimeout(() => {
          setGraphNodes(nodes.map(n => ({ ...n })));
          setVisibleEdges([]);
          setCurrentNodeIndex(0);
          setStats({ nodes: 0, edges: 0, cycles: 0 });
          setPhase('building');
        }, 3000);
      }, 2500);
    }
  }, [currentNodeIndex, phase]);

  return (
    <div className="h-full w-full bg-gradient-to-br from-slate-950 via-blue-950/30 to-slate-900 p-6">
      <div className="max-w-7xl mx-auto h-full flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-blue-500/20 border border-blue-500/30 flex items-center justify-center">
              <Network className="h-5 w-5 text-blue-400" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Neo4j Dependency Graph</h2>
              <p className="text-xs text-slate-400">Real-time BFS traversal with DEPENDS_ON relationships</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-blue-400 border-blue-400">
              {phase === 'building' && 'Building Graph'}
              {phase === 'analyzing' && 'Detecting Cycles'}
              {phase === 'complete' && 'Stored in Neo4j'}
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 flex-1">
          {/* Graph Visualization */}
          <Card className="col-span-2 bg-slate-900/50 border-slate-700 relative overflow-hidden">
            <CardHeader className="pb-3">
              <CardTitle className="text-white text-sm flex items-center gap-2">
                <Database className="h-4 w-4 text-blue-400" />
                Dependency Graph Visualization
              </CardTitle>
            </CardHeader>
            <CardContent className="h-[calc(100%-4rem)]">
              <div className="relative w-full h-full bg-slate-950/50 rounded-lg border border-slate-700/50">
                <svg className="w-full h-full">
                  {/* Render edges */}
                  <AnimatePresence>
                    {visibleEdges.map((edge, i) => {
                      const fromNode = graphNodes.find(n => n.id === edge.from);
                      const toNode = graphNodes.find(n => n.id === edge.to);
                      if (!fromNode || !toNode) return null;

                      return (
                        <motion.line
                          key={`${edge.from}-${edge.to}`}
                          initial={{ pathLength: 0, opacity: 0 }}
                          animate={{ pathLength: 1, opacity: 1 }}
                          transition={{ duration: 0.5, delay: i * 0.1 }}
                          x1={`${fromNode.x}%`}
                          y1={`${fromNode.y}%`}
                          x2={`${toNode.x}%`}
                          y2={`${toNode.y}%`}
                          stroke={edge.type === 'cycle' ? '#f59e0b' : '#3b82f6'}
                          strokeWidth="2"
                          strokeDasharray={edge.type === 'cycle' ? '5,5' : '0'}
                          markerEnd="url(#arrowhead)"
                        />
                      );
                    })}
                  </AnimatePresence>

                  <defs>
                    <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
                      <polygon points="0 0, 10 3.5, 0 7" fill="#3b82f6" />
                    </marker>
                  </defs>
                </svg>

                {/* Render nodes */}
                {graphNodes.map((node, i) => (
                  <motion.div
                    key={node.id}
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: i * 0.15 }}
                    className="absolute"
                    style={{
                      left: `${node.x}%`,
                      top: `${node.y}%`,
                      transform: 'translate(-50%, -50%)'
                    }}
                  >
                    <div className={`
                      px-3 py-2 rounded-lg border-2 transition-all
                      ${node.status === 'pending' ? 'bg-slate-800 border-slate-600' : ''}
                      ${node.status === 'scanning' ? 'bg-blue-900/50 border-blue-500 animate-pulse' : ''}
                      ${node.status === 'complete' ? 'bg-green-900/30 border-green-500' : ''}
                      ${node.status === 'cycle' ? 'bg-yellow-900/30 border-yellow-500 animate-pulse' : ''}
                    `}>
                      <div className="flex items-center gap-2">
                        {node.status === 'complete' && <CheckCircle2 className="h-3 w-3 text-green-400" />}
                        {node.status === 'cycle' && <AlertTriangle className="h-3 w-3 text-yellow-400" />}
                        <span className="text-xs font-mono text-white whitespace-nowrap">{node.name}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-1">
                        {node.dependencies} deps
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Stats Panel */}
          <div className="space-y-3">
            <Card className="bg-slate-900/50 border-slate-700">
              <CardHeader className="pb-2">
                <CardTitle className="text-white text-sm flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-cyan-400" />
                  Graph Statistics
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/30">
                  <div className="text-2xl font-bold text-blue-400">{stats.nodes}</div>
                  <div className="text-xs text-slate-400">Nodes Created</div>
                </div>
                <div className="p-3 rounded-lg bg-cyan-500/10 border border-cyan-500/30">
                  <div className="text-2xl font-bold text-cyan-400">{stats.edges}</div>
                  <div className="text-xs text-slate-400">DEPENDS_ON Edges</div>
                </div>
                <div className="p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/30">
                  <div className="text-2xl font-bold text-yellow-400">{stats.cycles}</div>
                  <div className="text-xs text-slate-400">Circular Dependencies</div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-slate-900/50 border-slate-700">
              <CardHeader className="pb-2">
                <CardTitle className="text-white text-sm flex items-center gap-2">
                  <ArrowRight className="h-4 w-4 text-green-400" />
                  Algorithms Used
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex items-start gap-2 text-xs">
                  <Badge variant="outline" className="text-blue-400 border-blue-400 text-[10px]">BFS</Badge>
                  <span className="text-slate-300">Breadth-first traversal</span>
                </div>
                <div className="flex items-start gap-2 text-xs">
                  <Badge variant="outline" className="text-purple-400 border-purple-400 text-[10px]">DFS</Badge>
                  <span className="text-slate-300">Cycle detection</span>
                </div>
                <div className="flex items-start gap-2 text-xs">
                  <Badge variant="outline" className="text-green-400 border-green-400 text-[10px]">Kahn</Badge>
                  <span className="text-slate-300">Topological sort</span>
                </div>
              </CardContent>
            </Card>

            {phase === 'complete' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <Card className="bg-green-900/20 border-green-500/30">
                  <CardContent className="pt-4">
                    <div className="flex items-center gap-2 text-green-400 text-xs">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Graph persisted to Neo4j</span>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
