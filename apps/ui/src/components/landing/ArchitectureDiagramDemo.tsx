import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Bot, Cpu, Database, Network, Activity, GitBranch, Zap, 
  Play, Pause, RotateCcw, Info, Layers, Shield, 
  Globe, Server, Lock, Workflow, ChevronRight, X,
  LucideIcon
} from 'lucide-react';

interface DataFlow {
  from: string;
  to: string;
  active: boolean;
  label?: string;
}

interface Node {
  id: string;
  name: string;
  icon: LucideIcon;
  x: number;
  y: number;
  color: string;
  layer: string;
  description: string;
  tech: string;
  pattern?: string;
}

interface Pattern {
  name: string;
  description: string;
  components: string[];
  icon: LucideIcon;
  color: string;
}

const patterns: Pattern[] = [
  {
    name: 'Event-Driven Architecture',
    description: 'Asynchronous communication via Kafka event bus enables loose coupling and scalability',
    components: ['kafka', 'orchestrator', 'build', 'test', 'deploy'],
    icon: Activity,
    color: 'purple'
  },
  {
    name: 'Microservices Pattern',
    description: 'Independent agents operate as autonomous services with dedicated responsibilities',
    components: ['build', 'test', 'deploy'],
    icon: Layers,
    color: 'cyan'
  },
  {
    name: 'CQRS (Command Query)',
    description: 'Separate read/write operations - Neo4j for queries, Kafka for commands',
    components: ['neo4j', 'kafka', 'orchestrator'],
    icon: Database,
    color: 'green'
  },
  {
    name: 'Saga Pattern',
    description: 'Distributed transactions across build→test→deploy with compensation on failure',
    components: ['build', 'test', 'deploy', 'kafka'],
    icon: Workflow,
    color: 'blue'
  },
  {
    name: 'Cache-Aside Pattern',
    description: 'Redis cache checked before expensive build operations to optimize performance',
    components: ['redis', 'build', 'jenkins'],
    icon: Zap,
    color: 'red'
  },
  {
    name: 'API Gateway Pattern',
    description: 'MCP Gateway serves as single entry point for all client interactions',
    components: ['gateway', 'orchestrator'],
    icon: Globe,
    color: 'orange'
  }
];

const steps = [
  {
    title: 'Request Reception',
    flows: [
      { from: 'client', to: 'gateway', active: true, label: 'HTTPS Request' }
    ],
    highlight: ['client', 'gateway'],
    description: 'User sends CI/CD request via web UI or CLI. MCP Gateway authenticates and validates.',
    pattern: 'API Gateway Pattern'
  },
  {
    title: 'Gateway Authentication',
    flows: [
      { from: 'client', to: 'gateway', active: false },
      { from: 'gateway', to: 'vault', active: true, label: 'Auth Check' }
    ],
    highlight: ['gateway', 'vault'],
    description: 'HashiCorp Vault validates credentials and issues JWT tokens for secure access.',
    pattern: 'Security Token Pattern'
  },
  {
    title: 'Orchestrator Processing',
    flows: [
      { from: 'gateway', to: 'vault', active: false },
      { from: 'gateway', to: 'orchestrator', active: true, label: 'MCP Request' }
    ],
    highlight: ['gateway', 'orchestrator'],
    description: 'Agent Orchestrator receives command and plans execution strategy.',
    pattern: 'Command Pattern'
  },
  {
    title: 'Event Publishing',
    flows: [
      { from: 'gateway', to: 'orchestrator', active: false },
      { from: 'orchestrator', to: 'kafka', active: true, label: 'build_task' }
    ],
    highlight: ['orchestrator', 'kafka'],
    description: 'Orchestrator publishes build_task event to Kafka topic. Event-driven flow begins.',
    pattern: 'Event-Driven Architecture'
  },
  {
    title: 'Build Agent Consumption',
    flows: [
      { from: 'orchestrator', to: 'kafka', active: false },
      { from: 'kafka', to: 'build', active: true, label: 'Consume' }
    ],
    highlight: ['kafka', 'build'],
    description: 'BuildAgent consumes event from Kafka. Begins processing build task.',
    pattern: 'Pub/Sub Pattern'
  },
  {
    title: 'Cache Lookup',
    flows: [
      { from: 'kafka', to: 'build', active: false },
      { from: 'build', to: 'redis', active: true, label: 'Check Hash' }
    ],
    highlight: ['build', 'redis'],
    description: 'BuildAgent queries Redis for cached artifacts using content hash.',
    pattern: 'Cache-Aside Pattern'
  },
  {
    title: 'Jenkins Build Execution',
    flows: [
      { from: 'build', to: 'redis', active: false },
      { from: 'build', to: 'jenkins', active: true, label: 'Trigger Job' }
    ],
    highlight: ['build', 'jenkins'],
    description: 'Cache miss detected. BuildAgent triggers Jenkins pipeline for fresh build.',
    pattern: 'Proxy Pattern'
  },
  {
    title: 'Build Status Logging',
    flows: [
      { from: 'build', to: 'jenkins', active: false },
      { from: 'build', to: 'kafka', active: true, label: 'build_event' }
    ],
    highlight: ['build', 'kafka'],
    description: 'BuildAgent publishes build status to audit_event topic for tracking.',
    pattern: 'Event Sourcing'
  },
  {
    title: 'Test Agent Activation',
    flows: [
      { from: 'build', to: 'kafka', active: false },
      { from: 'kafka', to: 'test', active: true, label: 'test_task' }
    ],
    highlight: ['kafka', 'test'],
    description: 'Build success triggers test_task event. TestAgent consumes and prepares.',
    pattern: 'Saga Pattern'
  },
  {
    title: 'GraphRAG Query',
    flows: [
      { from: 'kafka', to: 'test', active: false },
      { from: 'test', to: 'neo4j', active: true, label: 'Cypher Query' }
    ],
    highlight: ['test', 'neo4j'],
    description: 'TestAgent queries Neo4j for test history, dependencies, and failure patterns.',
    pattern: 'CQRS (Command Query)'
  },
  {
    title: 'Test Execution',
    flows: [
      { from: 'test', to: 'neo4j', active: false },
      { from: 'test', to: 'jenkins', active: true, label: 'Run Tests' }
    ],
    highlight: ['test', 'jenkins'],
    description: 'TestAgent executes test suite via Jenkins. Smart test selection based on graph data.',
    pattern: 'Strategy Pattern'
  },
  {
    title: 'Deploy Agent Invocation',
    flows: [
      { from: 'test', to: 'jenkins', active: false },
      { from: 'kafka', to: 'deploy', active: true, label: 'deploy_task' }
    ],
    highlight: ['kafka', 'deploy'],
    description: 'Tests pass. Kafka publishes deploy_task event to DeployAgent.',
    pattern: 'Saga Pattern'
  },
  {
    title: 'Dependency Analysis',
    flows: [
      { from: 'kafka', to: 'deploy', active: false },
      { from: 'deploy', to: 'neo4j', active: true, label: 'Impact Query' }
    ],
    highlight: ['deploy', 'neo4j'],
    description: 'DeployAgent analyzes deployment impact using graph traversal.',
    pattern: 'Repository Pattern'
  },
  {
    title: 'Deployment Execution',
    flows: [
      { from: 'deploy', to: 'neo4j', active: false },
      { from: 'deploy', to: 'jenkins', active: true, label: 'Deploy' }
    ],
    highlight: ['deploy', 'jenkins'],
    description: 'DeployAgent executes blue-green deployment via Jenkins.',
    pattern: 'Blue-Green Deployment'
  },
  {
    title: 'Result Caching',
    flows: [
      { from: 'deploy', to: 'jenkins', active: false },
      { from: 'deploy', to: 'redis', active: true, label: 'Store Result' }
    ],
    highlight: ['deploy', 'redis'],
    description: 'Deployment artifacts and metadata cached in Redis for fast rollback.',
    pattern: 'Cache-Aside Pattern'
  },
  {
    title: 'Status Reporting',
    flows: [
      { from: 'deploy', to: 'redis', active: false },
      { from: 'deploy', to: 'kafka', active: true, label: 'Success Event' }
    ],
    highlight: ['deploy', 'kafka'],
    description: 'DeployAgent publishes deployment success to Kafka for audit trail.',
    pattern: 'Event Sourcing'
  },
  {
    title: 'Client Notification',
    flows: [
      { from: 'deploy', to: 'kafka', active: false },
      { from: 'kafka', to: 'orchestrator', active: true, label: 'Aggregate' },
      { from: 'orchestrator', to: 'gateway', active: true, label: 'Response' }
    ],
    highlight: ['kafka', 'orchestrator', 'gateway'],
    description: 'Orchestrator aggregates results and sends final status to client via Gateway.',
    pattern: 'Aggregator Pattern'
  },
  {
    title: 'Graph Update',
    flows: [
      { from: 'orchestrator', to: 'gateway', active: false },
      { from: 'orchestrator', to: 'neo4j', active: true, label: 'Update Graph' }
    ],
    highlight: ['orchestrator', 'neo4j'],
    description: 'Pipeline completion updates Neo4j with new relationships and metrics.',
    pattern: 'Write-Behind Pattern'
  }
];

export function ArchitectureDiagramDemo() {
  const [activeFlow, setActiveFlow] = useState<DataFlow[]>([]);
  const [step, setStep] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [selectedPattern, setSelectedPattern] = useState<Pattern | null>(null);
  const [showPatterns, setShowPatterns] = useState(true);

  const nodes: Node[] = [
    {
      id: 'client',
      name: 'Client',
      icon: Globe,
      x: 50,
      y: 8,
      color: 'slate',
      layer: 'Presentation',
      description: 'Web UI or CLI interface for user interactions',
      tech: 'React + Vite',
      pattern: 'MVC Pattern'
    },
    {
      id: 'gateway',
      name: 'MCP Gateway',
      icon: Shield,
      x: 60,
      y: 28,
      color: 'orange',
      layer: 'Gateway',
      description: 'API Gateway implementing MCP protocol',
      tech: 'Express.js',
      pattern: 'API Gateway'
    },
    {
      id: 'vault',
      name: 'HashiCorp Vault',
      icon: Lock,
      x: 20,
      y: 28,
      color: 'yellow',
      layer: 'Security',
      description: 'Secrets management and authentication',
      tech: 'Vault 1.15',
      pattern: 'Security Token'
    },
    {
      id: 'orchestrator',
      name: 'Agent Orchestrator',
      icon: Bot,
      x: 40,
      y: 38,
      color: 'blue',
      layer: 'Orchestration',
      description: 'Central AI-powered coordinator with LLM reasoning',
      tech: 'Node.js + OpenAI',
      pattern: 'Orchestrator'
    },
    {
      id: 'kafka',
      name: 'Kafka Event Bus',
      icon: Activity,
      x: 60,
      y: 52,
      color: 'purple',
      layer: 'Messaging',
      description: 'Distributed event streaming platform',
      tech: 'Kafka 7.4.0',
      pattern: 'Event Bus'
    },
    {
      id: 'build',
      name: 'Build Agent',
      icon: Cpu,
      x: 20,
      y: 56,
      color: 'cyan',
      layer: 'Workers',
      description: 'Autonomous build orchestration with caching',
      tech: 'Node.js',
      pattern: 'Worker Pool'
    },
    {
      id: 'test',
      name: 'Test Agent',
      icon: Cpu,
      x: 40,
      y: 66,
      color: 'cyan',
      layer: 'Workers',
      description: 'Intelligent test execution and analysis',
      tech: 'Node.js',
      pattern: 'Worker Pool'
    },
    {
      id: 'deploy',
      name: 'Deploy Agent',
      icon: Cpu,
      x: 80,
      y: 66,
      color: 'cyan',
      layer: 'Workers',
      description: 'Deployment orchestration with rollback support',
      tech: 'Node.js',
      pattern: 'Worker Pool'
    },
    {
      id: 'jenkins',
      name: 'Jenkins',
      icon: GitBranch,
      x: 20,
      y: 85,
      color: 'red',
      layer: 'Execution',
      description: 'CI/CD automation server',
      tech: 'Jenkins 2.426',
      pattern: 'Pipeline'
    },
    {
      id: 'redis',
      name: 'Redis Cache',
      icon: Database,
      x: 50,
      y: 85,
      color: 'red',
      layer: 'Cache',
      description: 'High-performance in-memory data store',
      tech: 'Redis 7.0',
      pattern: 'Cache-Aside'
    },
    {
      id: 'neo4j',
      name: 'Neo4j GraphDB',
      icon: Network,
      x: 80,
      y: 85,
      color: 'green',
      layer: 'Persistence',
      description: 'Graph database for relationship modeling',
      tech: 'Neo4j 5.15',
      pattern: 'GraphRAG'
    }
  ];

  useEffect(() => {
    if (isPaused) return;
    
    const interval = setInterval(() => {
      setStep((prev) => (prev + 1) % steps.length);
    }, 3500);

    return () => clearInterval(interval);
  }, [isPaused]);

  useEffect(() => {
    setActiveFlow(steps[step].flows);
    // Auto-select pattern based on current step
    const currentPattern = patterns.find(p => p.name === steps[step].pattern);
    if (currentPattern && showPatterns) {
      setSelectedPattern(currentPattern);
    }
  }, [step, showPatterns]);

  const isHighlighted = (nodeId: string) => steps[step].highlight.includes(nodeId);
  const isPatternActive = (patternName: string) => steps[step].pattern === patternName;

  const getConnectionPath = (fromId: string, toId: string) => {
    const from = nodes.find(n => n.id === fromId);
    const to = nodes.find(n => n.id === toId);
    if (!from || !to) return '';
    return `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
  };

  const handleReset = () => {
    setStep(0);
    setIsPaused(false);
    setSelectedNode(null);
  };

  const handleNodeClick = (node: Node) => {
    setSelectedNode(node);
    setIsPaused(true);
  };

  const getColorClasses = (color: string, highlighted: boolean) => {
    const colors = {
      blue: highlighted ? 'bg-blue-500/20 border-blue-400 shadow-blue-400/50 text-blue-400' : 'border-blue-500/30 text-blue-400',
      cyan: highlighted ? 'bg-cyan-500/20 border-cyan-400 shadow-cyan-400/50 text-cyan-400' : 'border-cyan-500/30 text-cyan-400',
      purple: highlighted ? 'bg-purple-500/20 border-purple-400 shadow-purple-400/50 text-purple-400' : 'border-purple-500/30 text-purple-400',
      red: highlighted ? 'bg-red-500/20 border-red-400 shadow-red-400/50 text-red-400' : 'border-red-500/30 text-red-400',
      green: highlighted ? 'bg-green-500/20 border-green-400 shadow-green-400/50 text-green-400' : 'border-green-500/30 text-green-400',
      orange: highlighted ? 'bg-orange-500/20 border-orange-400 shadow-orange-400/50 text-orange-400' : 'border-orange-500/30 text-orange-400',
      yellow: highlighted ? 'bg-yellow-500/20 border-yellow-400 shadow-yellow-400/50 text-yellow-400' : 'border-yellow-500/30 text-yellow-400',
      slate: highlighted ? 'bg-slate-500/20 border-slate-400 shadow-slate-400/50 text-slate-400' : 'border-slate-500/30 text-slate-400',
    };
    return colors[color as keyof typeof colors] || colors.slate;
  };

  return (
    <div className="w-full h-full bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex">
      {/* Main Diagram Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-700 bg-slate-900/90 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center">
                <Layers className="h-6 w-6 text-white" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">System Architecture</h3>
                <p className="text-xs text-slate-400">11-Tier microservices with event-driven patterns</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowPatterns(!showPatterns)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  showPatterns 
                    ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30' 
                    : 'bg-slate-800 text-slate-400 border border-slate-700'
                }`}
              >
                <Info className="h-3.5 w-3.5 inline mr-1.5" />
                Patterns
              </button>
              <div className="flex items-center gap-2 bg-slate-800/50 rounded-lg px-3 py-1.5 border border-slate-700">
                <button
                  onClick={() => setIsPaused(!isPaused)}
                  className="text-slate-300 hover:text-white transition"
                >
                  {isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                </button>
                <div className="w-px h-4 bg-slate-700" />
                <button
                  onClick={handleReset}
                  className="text-slate-300 hover:text-white transition"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <div className={`h-2 w-2 rounded-full ${isPaused ? 'bg-yellow-400' : 'bg-green-400 animate-pulse'}`} />
                <span className="text-xs text-slate-400">{isPaused ? 'Paused' : 'Live'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Architecture Diagram */}
        <div className="flex-1 relative px-20 py-8">
          {/* Layer Labels */}
          <div className="absolute left-6 top-0 bottom-0 flex flex-col justify-around z-20 py-16">
            {['Presentation', 'Gateway', 'Security', 'Orchestration', 'Messaging', 'Workers', 'Execution'].map((layer) => (
              <div key={layer} className="flex items-center justify-center h-16">
                <div 
                  className="text-[10px] font-bold text-slate-500 tracking-widest uppercase whitespace-nowrap"
                  style={{ 
                    writingMode: 'vertical-rl',
                    textOrientation: 'mixed',
                    transform: 'rotate(180deg)'
                  }}
                >
                  {layer}
                </div>
              </div>
            ))}
          </div>

          <svg className="absolute inset-0 w-full h-full" style={{ zIndex: 1 }}>
            <defs>
              <linearGradient id="flowGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#3b82f6" stopOpacity="0" />
                <stop offset="50%" stopColor="#3b82f6" stopOpacity="1" />
                <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
              </linearGradient>
              <filter id="glow">
                <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
                <feMerge>
                  <feMergeNode in="coloredBlur"/>
                  <feMergeNode in="SourceGraphic"/>
                </feMerge>
              </filter>
            </defs>

            {/* Connection Lines */}
            {activeFlow.map((flow, idx) => {
              const from = nodes.find(n => n.id === flow.from);
              const to = nodes.find(n => n.id === flow.to);
              if (!from || !to) return null;

              return (
                <g key={`${flow.from}-${flow.to}-${idx}`}>
                  <motion.line
                    x1={`${from.x}%`}
                    y1={`${from.y}%`}
                    x2={`${to.x}%`}
                    y2={`${to.y}%`}
                    stroke={flow.active ? "#3b82f6" : "#475569"}
                    strokeWidth={flow.active ? "3" : "2"}
                    strokeDasharray={flow.active ? "0" : "5,5"}
                    filter={flow.active ? "url(#glow)" : "none"}
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ 
                      pathLength: 1, 
                      opacity: flow.active ? 1 : 0.2,
                    }}
                    transition={{ duration: 0.6 }}
                  />
                  {flow.active && flow.label && (
                    <motion.text
                      x={`${(from.x + to.x) / 2}%`}
                      y={`${(from.y + to.y) / 2}%`}
                      fill="#60a5fa"
                      fontSize="11"
                      fontWeight="700"
                      textAnchor="middle"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="pointer-events-none"
                    >
                      <tspan dy="-10">{flow.label}</tspan>
                    </motion.text>
                  )}
                  {flow.active && (
                    <motion.circle
                      r="6"
                      fill="#60a5fa"
                      filter="url(#glow)"
                    >
                      <animateMotion
                        dur="2s"
                        repeatCount="indefinite"
                        path={getConnectionPath(flow.from, flow.to)}
                      />
                    </motion.circle>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Nodes */}
          {nodes.map((node) => {
            const Icon = node.icon;
            const highlighted = isHighlighted(node.id);
            const isSelected = selectedNode?.id === node.id;

            return (
              <motion.div
                key={node.id}
                className="absolute cursor-pointer"
                style={{
                  left: `${node.x}%`,
                  top: `${node.y}%`,
                  transform: 'translate(-50%, -50%)',
                  zIndex: isSelected ? 30 : highlighted ? 20 : 10
                }}
                animate={{
                  scale: isSelected ? 1.15 : highlighted ? 1.1 : 1,
                }}
                whileHover={{ scale: 1.12 }}
                transition={{ duration: 0.3 }}
                onClick={() => handleNodeClick(node)}
              >
                <div className="relative flex flex-col items-center gap-2 group">
                  <motion.div 
                    className={`
                      relative h-16 w-16 rounded-xl flex items-center justify-center
                      border-2 shadow-lg transition-all duration-300
                      ${highlighted || isSelected
                        ? getColorClasses(node.color, true)
                        : 'bg-slate-800/80 border-slate-600 text-slate-400'
                      }
                      hover:border-blue-400
                    `}
                    animate={{
                      boxShadow: highlighted || isSelected
                        ? `0 0 30px ${node.color === 'blue' ? 'rgba(59, 130, 246, 0.6)' : 
                                       node.color === 'cyan' ? 'rgba(34, 211, 238, 0.6)' :
                                       node.color === 'purple' ? 'rgba(168, 85, 247, 0.6)' :
                                       node.color === 'red' ? 'rgba(239, 68, 68, 0.6)' :
                                       node.color === 'green' ? 'rgba(34, 197, 94, 0.6)' :
                                       node.color === 'orange' ? 'rgba(249, 115, 22, 0.6)' :
                                       node.color === 'yellow' ? 'rgba(234, 179, 8, 0.6)' :
                                       'rgba(148, 163, 184, 0.6)'}`
                        : '0 4px 6px rgba(0, 0, 0, 0.3)'
                    }}
                  >
                    <Icon className="h-7 w-7" />
                    {(highlighted || isSelected) && (
                      <motion.div
                        className="absolute inset-0 rounded-xl border-2 border-blue-400"
                        initial={{ scale: 1, opacity: 1 }}
                        animate={{ scale: 1.5, opacity: 0 }}
                        transition={{ duration: 1.5, repeat: Infinity }}
                      />
                    )}
                  </motion.div>
                  
                  <div className={`
                    px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap
                    border backdrop-blur-sm transition-all duration-300
                    ${highlighted || isSelected
                      ? getColorClasses(node.color, true).split(' ').slice(0, 2).join(' ') + ' border-opacity-40'
                      : 'bg-slate-800/90 text-slate-300 border-slate-600'
                    }
                    group-hover:border-blue-400 group-hover:text-blue-400
                  `}>
                    {node.name}
                  </div>

                  {/* Tooltip on Hover */}
                  <AnimatePresence>
                    {!selectedNode && (
                      <motion.div
                        className="absolute top-full mt-3 hidden group-hover:block z-50"
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                      >
                        <div className="bg-slate-900 border border-slate-700 rounded-lg p-4 shadow-2xl min-w-[240px] max-w-[280px]">
                          <div className="text-sm font-semibold text-white mb-2">{node.name}</div>
                          <div className="text-xs text-slate-400 mb-3 leading-relaxed">{node.description}</div>
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-slate-500 font-medium">Tech:</span>
                              <span className="text-xs text-cyan-400 font-mono">{node.tech}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-slate-500 font-medium">Pattern:</span>
                              <span className="text-xs text-purple-400">{node.pattern}</span>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Bottom Controls */}
        <div className="px-6 py-3 border-t border-slate-700 bg-slate-900/90 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <div className="text-xs font-semibold text-white">
                  Step {step + 1} of {steps.length}
                </div>
                <ChevronRight className="h-3 w-3 text-slate-500" />
                <div className="text-xs text-slate-400">
                  {steps[step].title}
                </div>
              </div>
              <div className="text-[10px] text-slate-500 leading-relaxed max-w-2xl">
                {steps[step].description}
              </div>
            </div>
            <div className="flex gap-1 ml-4">
              {steps.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setStep(idx);
                    setIsPaused(true);
                  }}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    idx === step ? 'w-8 bg-blue-400' : 'w-1.5 bg-slate-700 hover:bg-slate-600'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Sidebar */}
      <AnimatePresence>
        {(selectedNode || (showPatterns && selectedPattern)) && (
          <motion.div
            initial={{ x: 400, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 400, opacity: 0 }}
            transition={{ type: 'spring', damping: 25 }}
            className="w-80 border-l border-slate-700 bg-slate-900/95 backdrop-blur-sm overflow-y-auto"
          >
            {selectedNode ? (
              <div className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className={`h-12 w-12 rounded-xl flex items-center justify-center border-2 ${
                      getColorClasses(selectedNode.color, true)
                    }`}>
                      <selectedNode.icon className="h-6 w-6" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-white">{selectedNode.name}</h3>
                      <p className="text-xs text-slate-400">{selectedNode.layer} Layer</p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedNode(null);
                      setIsPaused(false);
                    }}
                    className="text-slate-400 hover:text-white transition"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <div className="text-xs font-semibold text-slate-400 mb-2">Description</div>
                    <p className="text-sm text-slate-300 leading-relaxed">{selectedNode.description}</p>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-slate-400 mb-2">Technology Stack</div>
                    <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700">
                      <code className="text-xs text-cyan-400 font-mono">{selectedNode.tech}</code>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-slate-400 mb-2">Design Pattern</div>
                    <div className="bg-purple-500/10 rounded-lg p-3 border border-purple-500/30">
                      <div className="text-xs font-medium text-purple-400">{selectedNode.pattern}</div>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-slate-400 mb-2">Responsibilities</div>
                    <div className="space-y-2">
                      {selectedNode.id === 'orchestrator' && (
                        <>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-blue-400 flex-shrink-0" />
                            <span>Receives and interprets user commands via MCP</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-blue-400 flex-shrink-0" />
                            <span>Plans execution strategy using LLM reasoning</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-blue-400 flex-shrink-0" />
                            <span>Publishes task events to Kafka topics</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-blue-400 flex-shrink-0" />
                            <span>Aggregates results and updates graph</span>
                          </div>
                        </>
                      )}
                      {(selectedNode.id === 'build' || selectedNode.id === 'test' || selectedNode.id === 'deploy') && (
                        <>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-cyan-400 flex-shrink-0" />
                            <span>Subscribes to Kafka task topics</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-cyan-400 flex-shrink-0" />
                            <span>Executes autonomous decision-making</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-cyan-400 flex-shrink-0" />
                            <span>Publishes status events back to Kafka</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-cyan-400 flex-shrink-0" />
                            <span>Handles failures with retry/rollback logic</span>
                          </div>
                        </>
                      )}
                      {selectedNode.id === 'kafka' && (
                        <>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-purple-400 flex-shrink-0" />
                            <span>Manages 5 event topics (build, test, deploy, audit, events)</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-purple-400 flex-shrink-0" />
                            <span>Ensures event ordering and delivery guarantees</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-purple-400 flex-shrink-0" />
                            <span>Provides event replay for audit trails</span>
                          </div>
                        </>
                      )}
                      {selectedNode.id === 'neo4j' && (
                        <>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-green-400 flex-shrink-0" />
                            <span>Models service dependencies as graph relationships</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-green-400 flex-shrink-0" />
                            <span>Stores deployment history and failure patterns</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-green-400 flex-shrink-0" />
                            <span>Powers GraphRAG queries for intelligent decisions</span>
                          </div>
                        </>
                      )}
                      {selectedNode.id === 'redis' && (
                        <>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-red-400 flex-shrink-0" />
                            <span>Caches build artifacts by content hash</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-red-400 flex-shrink-0" />
                            <span>Stores deployment metadata for rollbacks</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-red-400 flex-shrink-0" />
                            <span>Manages worker health status and metrics</span>
                          </div>
                        </>
                      )}
                      {selectedNode.id === 'jenkins' && (
                        <>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-red-400 flex-shrink-0" />
                            <span>Executes 8-stage build pipelines</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-red-400 flex-shrink-0" />
                            <span>Manages test execution and reporting</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-red-400 flex-shrink-0" />
                            <span>Handles deployment automation</span>
                          </div>
                        </>
                      )}
                      {selectedNode.id === 'gateway' && (
                        <>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-orange-400 flex-shrink-0" />
                            <span>Implements MCP protocol specification</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-orange-400 flex-shrink-0" />
                            <span>Routes requests to orchestrator</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-orange-400 flex-shrink-0" />
                            <span>Handles authentication and rate limiting</span>
                          </div>
                        </>
                      )}
                      {selectedNode.id === 'vault' && (
                        <>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-yellow-400 flex-shrink-0" />
                            <span>Manages secrets and API keys</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-yellow-400 flex-shrink-0" />
                            <span>Issues and validates JWT tokens</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-yellow-400 flex-shrink-0" />
                            <span>Encrypts sensitive configuration</span>
                          </div>
                        </>
                      )}
                      {selectedNode.id === 'client' && (
                        <>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-slate-400 flex-shrink-0" />
                            <span>Provides conversational UI for pipeline control</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-slate-400 flex-shrink-0" />
                            <span>Real-time dashboard with WebSocket updates</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-slate-400 flex-shrink-0" />
                            <span>CLI tool for automation scripts</span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : selectedPattern && (
              <div className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className={`h-12 w-12 rounded-xl flex items-center justify-center border-2 ${
                      getColorClasses(selectedPattern.color, true)
                    }`}>
                      <selectedPattern.icon className="h-6 w-6" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-white">{selectedPattern.name}</h3>
                      <p className="text-xs text-slate-400">Design Pattern</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowPatterns(false)}
                    className="text-slate-400 hover:text-white transition"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <div className="text-xs font-semibold text-slate-400 mb-2">Description</div>
                    <p className="text-sm text-slate-300 leading-relaxed">{selectedPattern.description}</p>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-slate-400 mb-2">Involved Components</div>
                    <div className="space-y-2">
                      {selectedPattern.components.map(compId => {
                        const node = nodes.find(n => n.id === compId);
                        if (!node) return null;
                        const Icon = node.icon;
                        return (
                          <div key={compId} className="flex items-center gap-2 bg-slate-800/50 rounded-lg p-2 border border-slate-700">
                            <div className={`h-8 w-8 rounded-lg flex items-center justify-center border ${
                              getColorClasses(node.color, false)
                            }`}>
                              <Icon className="h-4 w-4" />
                            </div>
                            <span className="text-xs text-slate-300">{node.name}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-slate-400 mb-2">Benefits</div>
                    <div className="space-y-2">
                      {selectedPattern.name === 'Event-Driven Architecture' && (
                        <>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-purple-400 flex-shrink-0" />
                            <span>Loose coupling between services</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-purple-400 flex-shrink-0" />
                            <span>Asynchronous processing for better performance</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-purple-400 flex-shrink-0" />
                            <span>Event replay for debugging and audit</span>
                          </div>
                        </>
                      )}
                      {selectedPattern.name === 'Microservices Pattern' && (
                        <>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-cyan-400 flex-shrink-0" />
                            <span>Independent deployment and scaling</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-cyan-400 flex-shrink-0" />
                            <span>Technology diversity per service</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-cyan-400 flex-shrink-0" />
                            <span>Fault isolation and resilience</span>
                          </div>
                        </>
                      )}
                      {selectedPattern.name === 'CQRS (Command Query)' && (
                        <>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-green-400 flex-shrink-0" />
                            <span>Optimized read and write models</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-green-400 flex-shrink-0" />
                            <span>Scalability through separation</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-green-400 flex-shrink-0" />
                            <span>Complex query support via graph</span>
                          </div>
                        </>
                      )}
                      {selectedPattern.name === 'Saga Pattern' && (
                        <>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-blue-400 flex-shrink-0" />
                            <span>Distributed transaction management</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-blue-400 flex-shrink-0" />
                            <span>Automatic compensation on failure</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-blue-400 flex-shrink-0" />
                            <span>Data consistency across services</span>
                          </div>
                        </>
                      )}
                      {selectedPattern.name === 'Cache-Aside Pattern' && (
                        <>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-red-400 flex-shrink-0" />
                            <span>Reduced latency for repeated builds</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-red-400 flex-shrink-0" />
                            <span>Lower Jenkins server load</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-red-400 flex-shrink-0" />
                            <span>Cost optimization via caching</span>
                          </div>
                        </>
                      )}
                      {selectedPattern.name === 'API Gateway Pattern' && (
                        <>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-orange-400 flex-shrink-0" />
                            <span>Single entry point simplifies clients</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-orange-400 flex-shrink-0" />
                            <span>Centralized authentication/authorization</span>
                          </div>
                          <div className="flex items-start gap-2 text-xs text-slate-300">
                            <ChevronRight className="h-3 w-3 mt-0.5 text-orange-400 flex-shrink-0" />
                            <span>Request routing and protocol translation</span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="bg-blue-500/10 rounded-lg p-3 border border-blue-500/30">
                    <div className="text-xs font-medium text-blue-400 mb-1">Current Step</div>
                    <div className="text-xs text-slate-300">{steps[step].title}</div>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
