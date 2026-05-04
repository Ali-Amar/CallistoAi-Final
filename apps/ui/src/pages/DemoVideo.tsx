import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Play, Pause, RotateCcw, Volume2, VolumeX, Sparkles,
  Bot, Workflow, Activity, Network, Database, Zap,
  CheckCircle, Clock, TrendingUp, Shield,
  LucideIcon, Maximize, Minimize, Rocket, Star, Github,
  GitGraph, ScanSearch, Globe, MessageSquare, FolderGit2, Cpu
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import ChatPageDemo from '@/components/landing/ChatPageDemo';
import DashboardPipelineDemo from '@/components/landing/DashboardPipelineDemo';
import DashboardMetricsDemo from '@/components/landing/DashboardMetricsDemo';
import IntegrationsPageDemo from '@/components/landing/IntegrationsPageDemo';
import CodeGraphScanDemo from '@/components/landing/CodeGraphScanDemo';
import ArchitectureDetectionDemo from '@/components/landing/ArchitectureDetectionDemo';
import LanguageDetectionDemo from '@/components/landing/LanguageDetectionDemo';
import StreamingChatDemo from '@/components/landing/StreamingChatDemo';
import SmartDownloadDemo from '@/components/landing/SmartDownloadDemo';
import RehabilitateAgentDemo from '@/components/landing/RehabilitateAgentDemo';
import { AnimatedGradientBackground } from '@/components/landing/AnimatedGradientBackground';

interface DemoSegment {
  id: number;
  title: string;
  subtitle: string;
  description: string[];
  features: string[];
  component?: React.ComponentType;
  customRender?: () => React.ReactNode;
  icon: LucideIcon;
  color: string;
  duration: number;
  showGradient: boolean;
}

// Introduction Frame Component
const IntroFrame = () => (
  <div className="h-full w-full flex flex-col items-center justify-center bg-black text-white">
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 1, delay: 0.3 }}
      className="text-center space-y-8 max-w-4xl px-8"
    >
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.8, delay: 0.5 }}
      >
        <Rocket className="w-24 h-24 mx-auto text-blue-500 mb-6" />
      </motion.div>
      
      <motion.h1
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.8 }}
        className="text-6xl font-bold bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 bg-clip-text text-transparent"
      >
        Introducing First
      </motion.h1>
      
      <motion.h2
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 1.1 }}
        className="text-7xl font-extrabold"
      >
        Conversational Agentic
      </motion.h2>
      
      <motion.h2
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 1.4 }}
        className="text-7xl font-extrabold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent"
      >
        CI/CD Platform
      </motion.h2>
      
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, delay: 1.8 }}
        className="flex items-center justify-center gap-4 pt-4"
      >
        <Badge className="bg-green-500/20 text-green-400 border-green-500/50 px-6 py-2 text-lg">
          <Github className="w-5 h-5 mr-2" />
          100% Open Source
        </Badge>
        <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/50 px-6 py-2 text-lg">
          <Star className="w-5 h-5 mr-2" />
          MIT Licensed
        </Badge>
      </motion.div>
    </motion.div>
  </div>
);

// Core Features Frame Component
const CoreFeaturesFrame = () => {
  const features = [
    {
      icon: Bot,
      title: "Conversational AI",
      description: "Talk to your CI/CD like a team member",
      gradient: "from-blue-500 to-cyan-500"
    },
    {
      icon: Workflow,
      title: "Autonomous Agents",
      description: "BuildAgent, TestAgent, DeployAgent work together",
      gradient: "from-purple-500 to-pink-500"
    },
    {
      icon: Database,
      title: "GraphRAG Intelligence",
      description: "Neo4j-powered contextual understanding",
      gradient: "from-green-500 to-emerald-500"
    },
    {
      icon: Zap,
      title: "Event-Driven Architecture",
      description: "Kafka-based real-time orchestration",
      gradient: "from-orange-500 to-red-500"
    }
  ];

  return (
    <div className="h-full w-full flex flex-col items-center justify-center bg-black text-white px-12">
      <motion.h2
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8 }}
        className="text-5xl font-bold mb-16 text-center"
      >
        Core Features
      </motion.h2>
      
      <div className="grid grid-cols-2 gap-8 max-w-5xl">
        {features.map((feature, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, x: index % 2 === 0 ? -30 : 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.3 + index * 0.2 }}
            className="bg-zinc-900 border border-zinc-800 rounded-xl p-8 hover:border-zinc-700 transition-colors"
          >
            <div className={`w-16 h-16 rounded-lg bg-gradient-to-br ${feature.gradient} flex items-center justify-center mb-4`}>
              <feature.icon className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-2xl font-bold mb-2">{feature.title}</h3>
            <p className="text-zinc-400 text-lg">{feature.description}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

// Outro Frame Component
const OutroFrame = () => (
  <div className="h-full w-full flex flex-col items-center justify-center text-white relative overflow-hidden">
    <AnimatedGradientBackground />
    
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 1 }}
      className="text-center space-y-8 max-w-4xl px-8 relative z-10"
    >
      <motion.div
        animate={{ 
          rotate: [0, 10, -10, 10, 0],
          scale: [1, 1.1, 1]
        }}
        transition={{ duration: 2, repeat: Infinity, repeatDelay: 1 }}
      >
        <Sparkles className="w-20 h-20 mx-auto text-yellow-400 mb-6" />
      </motion.div>
      
      <h2 className="text-6xl font-bold mb-4">
        Ready to Transform Your CI/CD?
      </h2>
      
      <p className="text-2xl text-zinc-300 mb-8">
        Join the open-source revolution in conversational DevOps
      </p>
      
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.5 }}
        className="flex items-center justify-center gap-6"
      >
        <Button size="lg" className="bg-white text-black hover:bg-zinc-200 text-xl px-8 py-6">
          <Github className="mr-2 h-6 w-6" />
          Star on GitHub
        </Button>
        <Button size="lg" variant="outline" className="border-white text-white hover:bg-white/10 text-xl px-8 py-6">
          Get Started
        </Button>
      </motion.div>
      
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.8, delay: 1 }}
        className="pt-8"
      >
        <Badge className="bg-green-500/20 text-green-400 border-green-500/50 px-6 py-3 text-lg">
          <Shield className="w-5 h-5 mr-2" />
          MIT Licensed • Community Driven
        </Badge>
      </motion.div>
    </motion.div>
  </div>
);

const demoSegments: DemoSegment[] = [
  {
    id: 0,
    title: "Introduction",
    subtitle: "Welcome to CallistoAI",
    description: ["Introducing the first conversational agentic CI/CD platform"],
    features: [],
    customRender: () => <IntroFrame />,
    icon: Rocket,
    color: "blue",
    duration: 6,
    showGradient: false
  },
  {
    id: 1,
    title: "Core Features",
    subtitle: "What Makes CallistoAI Unique",
    description: ["Conversational AI, Autonomous Agents, GraphRAG, Event-Driven Architecture"],
    features: [],
    customRender: () => <CoreFeaturesFrame />,
    icon: Star,
    color: "purple",
    duration: 8,
    showGradient: false
  },
  {
    id: 2,
    title: 'Conversational AI Interface',
    subtitle: 'Natural Language CI/CD Control',
    description: [
      'Interact with your entire CI/CD pipeline using natural language commands',
      'AI-powered Agent Orchestrator understands intent and context',
      'Real-time visualization of pipeline execution with live updates',
      'Watch as BuildAgent, TestAgent, and DeployAgent work autonomously'
    ],
    features: [
      'Natural language processing',
      'Real-time pipeline visualization',
      'Autonomous agent execution',
      'Live status updates'
    ],
    component: ChatPageDemo,
    icon: Bot,
    color: 'blue',
    duration: 12,
    showGradient: true
  },
  {
    id: 3,
    title: 'Build → Test → Deploy Pipeline',
    subtitle: '8-Stage Automated Workflow',
    description: [
      'Complete end-to-end pipeline automation with intelligent orchestration',
      'Build stage: Clone → Install → Lint → Build → Test → Package',
      'Test stage: Unit tests → Integration tests → Coverage analysis',
      'Deploy stage: Pre-deploy checks → Deployment → Health verification'
    ],
    features: [
      '8-stage build pipeline',
      'Automated testing suite',
      'Blue-green deployment',
      'Rollback capabilities'
    ],
    component: DashboardPipelineDemo,
    icon: Workflow,
    color: 'cyan',
    duration: 12,
    showGradient: true
  },
  {
    id: 4,
    title: 'Real-Time System Monitoring',
    subtitle: 'Live Metrics & Health Dashboard',
    description: [
      'Monitor all infrastructure components with live health metrics',
      'Kafka event streaming ensures millisecond-latency updates',
      'Redis caching tracks build performance and system health',
      'Active builds dashboard with progress tracking and logs'
    ],
    features: [
      'Service health monitoring',
      'Real-time metrics',
      'Active builds tracking',
      'Performance analytics'
    ],
    component: DashboardMetricsDemo,
    icon: Activity,
    color: 'purple',
    duration: 10,
    showGradient: true
  },
  {
    id: 5,
    title: 'Cloud Integrations & IaC',
    subtitle: 'Multi-Cloud Infrastructure Automation',
    description: [
      'Tavily API-powered documentation crawler extracts provider CLIs',
      'Automatic API endpoint discovery and authentication flow detection',
      'Generate Infrastructure as Code for GCP, AWS, Azure, and more',
      'Choose from Terraform, Pulumi, or CloudFormation templates'
    ],
    features: [
      'Doc crawler (Tavily API)',
      'CLI extraction',
      'IaC generation',
      'Multi-cloud support'
    ],
    component: IntegrationsPageDemo,
    icon: Zap,
    color: 'orange',
    duration: 10,
    showGradient: true
  },
  {
    id: 6,
    title: 'Code Dependency Graph',
    subtitle: 'BFS Traversal → Neo4j Persistence',
    description: [
      'Automatically scans every downloaded project with BFS directory traversal',
      'Per-language regex import parsers extract dependency relationships',
      'Topological sort (Kahn\'s BFS) produces safe build order',
      'DFS 3-color cycle detection catches circular imports before they break CI'
    ],
    features: [
      'BFS directory scan',
      'Neo4j graph storage',
      'Topological sort',
      'Cycle detection'
    ],
    component: CodeGraphScanDemo,
    icon: GitGraph,
    color: 'blue',
    duration: 12,
    showGradient: true
  },
  {
    id: 7,
    title: 'Architecture Detection',
    subtitle: 'Max-Heap Scoring + LLM Reasoning',
    description: [
      'Scans project structure for 36 architecture indicator rules',
      'Max-heap priority queue scores 19 architecture types by evidence',
      'LLM confirms top candidate and provides reasoning',
      'Maps architecture to concrete CI/CD deployment strategy'
    ],
    features: [
      'Signal-based scoring',
      'Max-heap ranking',
      'LLM confirmation',
      'Deployment strategy'
    ],
    component: ArchitectureDetectionDemo,
    icon: ScanSearch,
    color: 'cyan',
    duration: 12,
    showGradient: true
  },
  {
    id: 8,
    title: 'Language Detection',
    subtitle: 'Zero-Config Platform Agnosticism',
    description: [
      'Detects primary and secondary languages from file extensions',
      'Identifies package managers: npm, pip, maven, cargo, go modules, etc.',
      'Fingerprints frameworks from dependency files (React, Django, Spring Boot)',
      'Platform fully adapts without any user configuration required'
    ],
    features: [
      '13+ languages',
      'Package manager detection',
      'Framework fingerprinting',
      'Zero configuration'
    ],
    component: LanguageDetectionDemo,
    icon: Globe,
    color: 'green',
    duration: 10,
    showGradient: true
  },
  {
    id: 9,
    title: 'Streaming Context Chat',
    subtitle: 'SSE Real-Time + Session Memory',
    description: [
      'Server-Sent Events (SSE) stream LLM responses token-by-token',
      'Sliding window memory stored in Redis for conversation continuity',
      'Project-linked context from Neo4j ensures AI has full codebase awareness',
      'Every message enriched with deployment history and graph insights'
    ],
    features: [
      'SSE streaming',
      'Redis memory',
      'Neo4j context',
      'Project-aware AI'
    ],
    component: StreamingChatDemo,
    icon: MessageSquare,
    color: 'purple',
    duration: 12,
    showGradient: true
  },
  {
    id: 10,
    title: 'Smart Project Download',
    subtitle: 'LLM-Powered Multi-Platform Clone',
    description: [
      'LLM infers platform from URL (GitHub, GitLab, BitBucket, Azure DevOps)',
      'Automatic credential lookup and decryption from encrypted storage',
      'Fire-and-forget pipeline: clone → code graph scan → architecture detect',
      'All results persisted to Neo4j for instant LLM context injection'
    ],
    features: [
      'LLM platform inference',
      'Auto credentials',
      'Background scan',
      'Neo4j storage'
    ],
    component: SmartDownloadDemo,
    icon: FolderGit2,
    color: 'yellow',
    duration: 12,
    showGradient: true
  },
  {
    id: 11,
    title: 'Rehabilitate Agent',
    subtitle: 'Self-Improving via 6 MCP Tools',
    description: [
      'Six MCP tools let agent analyze and modify its own instruction graph',
      'Failed execution paths are blacklisted with traceable reasoning',
      'Successful paths can be replayed to recover from failures',
      'Agent rewrites instructions autonomously creating self-healing pipelines'
    ],
    features: [
      '6 MCP tools',
      'Instruction rewriting',
      'Path blacklisting',
      'Self-healing'
    ],
    component: RehabilitateAgentDemo,
    icon: Cpu,
    color: 'red',
    duration: 12,
    showGradient: true
  },
  {
    id: 12,
    title: "Get Started",
    subtitle: "Join the Open Source Revolution",
    description: ["Transform your CI/CD with conversational AI"],
    features: [],
    customRender: () => <OutroFrame />,
    icon: Sparkles,
    color: "pink",
    duration: 6,
    showGradient: true
  }
];

export default function DemoVideo() {
  const [currentSegment, setCurrentSegment] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [progress, setProgress] = useState(0);
  const [segmentProgress, setSegmentProgress] = useState(0);

  // Auto-advance segments
  useEffect(() => {
    if (!isPlaying) return;

    const segment = demoSegments[currentSegment];
    const interval = setInterval(() => {
      setSegmentProgress((prev) => {
        const newProgress = prev + (100 / (segment.duration * 10));
        
        if (newProgress >= 100) {
          // Move to next segment
          if (currentSegment < demoSegments.length - 1) {
            setCurrentSegment((prev) => prev + 1);
            return 0;
          } else {
            // Loop back to start
            setCurrentSegment(0);
            return 0;
          }
        }
        
        return newProgress;
      });
    }, 100);

    return () => clearInterval(interval);
  }, [isPlaying, currentSegment]);

  // Calculate overall progress
  useEffect(() => {
    const totalDuration = demoSegments.reduce((sum, seg) => sum + seg.duration, 0);
    const completedDuration = demoSegments
      .slice(0, currentSegment)
      .reduce((sum, seg) => sum + seg.duration, 0);
    const currentSegmentDuration = demoSegments[currentSegment].duration;
    const currentProgress = (segmentProgress / 100) * currentSegmentDuration;
    
    setProgress(((completedDuration + currentProgress) / totalDuration) * 100);
  }, [currentSegment, segmentProgress]);

  const handlePlayPause = () => {
    setIsPlaying(!isPlaying);
  };

  const handleReset = () => {
    setCurrentSegment(0);
    setSegmentProgress(0);
    setIsPlaying(true);
  };

  const handleSegmentClick = (index: number) => {
    setCurrentSegment(index);
    setSegmentProgress(0);
    setIsPlaying(true);
  };

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  const segment = demoSegments[currentSegment];
  const CurrentComponent = segment.component;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
      {/* Header */}
      {!isFullscreen && (
        <motion.header 
          initial={{ y: -100 }}
          animate={{ y: 0 }}
          className="sticky top-0 z-50 bg-slate-950/80 backdrop-blur-xl border-b border-slate-800"
        >
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center">
                <Sparkles className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">
                  CallistoAI Demo
                </h1>
                <p className="text-xs text-slate-400">Complete Feature Walkthrough</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              {/* Progress Bar */}
              <div className="hidden md:flex items-center gap-3 bg-slate-800/50 rounded-full px-4 py-2 border border-slate-700">
                <Clock className="h-4 w-4 text-slate-400" />
                <div className="w-48">
                  <Progress value={progress} className="h-1.5" />
                </div>
                <span className="text-xs text-slate-400 font-mono">
                  {currentSegment + 1}/{demoSegments.length}
                </span>
              </div>

              {/* Controls */}
              <div className="flex items-center gap-2 bg-slate-800/50 rounded-lg px-3 py-2 border border-slate-700">
                <button
                  onClick={handlePlayPause}
                  className="text-slate-300 hover:text-white transition"
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </button>
                <div className="w-px h-4 bg-slate-700" />
                <button
                  onClick={handleReset}
                  className="text-slate-300 hover:text-white transition"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <div className="w-px h-4 bg-slate-700" />
                <button
                  onClick={() => setIsMuted(!isMuted)}
                  className="text-slate-300 hover:text-white transition"
                >
                  {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
                <div className="w-px h-4 bg-slate-700" />
                <button
                  onClick={toggleFullscreen}
                  className="text-slate-300 hover:text-white transition"
                  title="Toggle Fullscreen"
                >
                  <Maximize className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <div className={`h-2 w-2 rounded-full ${isPlaying ? 'bg-green-400 animate-pulse' : 'bg-yellow-400'}`} />
                <span className="text-xs text-slate-400">{isPlaying ? 'Playing' : 'Paused'}</span>
              </div>
            </div>
          </div>

          {/* Segment Progress */}
          <div className="mt-4">
            <Progress value={segmentProgress} className="h-1" />
          </div>
        </div>
      </motion.header>
      )}

      {/* Main Content - 2:1 Layout */}
      <div className={`${isFullscreen ? 'fixed inset-0 z-50 bg-slate-950' : 'container mx-auto px-6 py-8'}`}>
        <div className={`${isFullscreen ? 'h-full flex items-center justify-center' : 'grid grid-cols-3 gap-8'}`}>
          {/* Demo Component Area - 2 columns */}
          <div className={isFullscreen ? 'w-full h-full relative' : 'col-span-2'}>
            {/* Fullscreen Controls */}
            {isFullscreen && (
              <div className="absolute top-6 right-6 z-50 flex items-center gap-3 bg-slate-900/90 backdrop-blur-xl rounded-lg px-4 py-3 border border-slate-700">
                <button
                  onClick={handlePlayPause}
                  className="text-slate-300 hover:text-white transition"
                >
                  {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                </button>
                <div className="w-px h-5 bg-slate-700" />
                <button
                  onClick={handleReset}
                  className="text-slate-300 hover:text-white transition"
                >
                  <RotateCcw className="h-5 w-5" />
                </button>
                <div className="w-px h-5 bg-slate-700" />
                <button
                  onClick={toggleFullscreen}
                  className="text-slate-300 hover:text-white transition"
                  title="Exit Fullscreen"
                >
                  <Minimize className="h-5 w-5" />
                </button>
              </div>
            )}
            
            {/* Fullscreen Progress Bar */}
            {isFullscreen && (
              <div className="absolute bottom-0 left-0 right-0 z-50 bg-slate-900/90 backdrop-blur-xl border-t border-slate-700 p-4">
                <div className="flex items-center gap-4">
                  <div className="flex-1">
                    <Progress value={segmentProgress} className="h-2" />
                  </div>
                  <div className="text-xs text-slate-400 font-mono whitespace-nowrap">
                    {segment.title} • {currentSegment + 1}/{demoSegments.length}
                  </div>
                </div>
              </div>
            )}

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className={`rounded-2xl overflow-hidden border-2 border-slate-800 shadow-2xl bg-slate-900 relative ${
                isFullscreen ? 'h-full' : ''
              }`}
              style={isFullscreen ? { height: '100%' } : { height: '700px' }}
            >
              {/* Gradient Background for specific frames */}
              {segment.showGradient && (
                <div className="absolute inset-0 z-0">
                  <AnimatedGradientBackground />
                </div>
              )}
              
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentSegment}
                  initial={{ opacity: 0, x: 100 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -100 }}
                  transition={{ duration: 0.5 }}
                  className="w-full h-full relative z-10"
                >
                  {segment.customRender ? segment.customRender() : CurrentComponent && <CurrentComponent />}
                </motion.div>
              </AnimatePresence>
            </motion.div>
          </div>

          {/* Description Area - 1 column */}
          {!isFullscreen && (
            <div className="col-span-1 space-y-6">
              <AnimatePresence mode="wait">
              <motion.div
                key={currentSegment}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.4 }}
                className="space-y-6"
              >
                {/* Segment Header */}
                <div className="bg-gradient-to-br from-slate-800/80 to-slate-900/80 rounded-2xl p-6 border border-slate-700">
                  <div className="flex items-start gap-4 mb-4">
                    <div className={`h-14 w-14 rounded-xl bg-${segment.color}-500/20 border border-${segment.color}-500/30 flex items-center justify-center`}>
                      <segment.icon className={`h-7 w-7 text-${segment.color}-400`} />
                    </div>
                    <div className="flex-1">
                      <Badge variant="outline" className={`border-${segment.color}-500/50 text-${segment.color}-400 bg-${segment.color}-500/10 mb-2`}>
                        Feature {currentSegment + 1} of {demoSegments.length}
                      </Badge>
                      <h2 className="text-2xl font-bold text-white mb-1">
                        {segment.title}
                      </h2>
                      <p className="text-sm text-slate-400">
                        {segment.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {segment.description.map((desc, idx) => (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.1 }}
                        className="flex items-start gap-2"
                      >
                        <CheckCircle className={`h-4 w-4 text-${segment.color}-400 mt-0.5 flex-shrink-0`} />
                        <p className="text-sm text-slate-300 leading-relaxed">
                          {desc}
                        </p>
                      </motion.div>
                    ))}
                  </div>
                </div>

                {/* Key Features */}
                {segment.features.length > 0 && (
                  <div className="bg-slate-800/50 rounded-2xl p-6 border border-slate-700">
                    <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                      <TrendingUp className="h-5 w-5 text-cyan-400" />
                      Key Features
                    </h3>
                    <div className="grid grid-cols-1 gap-3">
                      {segment.features.map((feature, idx) => (
                        <motion.div
                          key={idx}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.4 + idx * 0.1 }}
                          className="bg-slate-900/50 rounded-lg p-3 border border-slate-700"
                        >
                          <span className="text-sm text-slate-300">{feature}</span>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Technical Stack */}
                {segment.features.length > 0 && (
                  <div className="bg-slate-800/50 rounded-2xl p-6 border border-slate-700">
                    <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                      <Shield className="h-5 w-5 text-purple-400" />
                      Technology Stack
                    </h3>
                    <div className="space-y-2">
                      {currentSegment === 2 && (
                        <>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-400">LLM</span>
                            <span className="text-blue-400 font-mono">OpenAI GPT-4</span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-400">Backend</span>
                            <span className="text-blue-400 font-mono">Node.js + Express</span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-400">Messaging</span>
                            <span className="text-blue-400 font-mono">Kafka 7.4.0</span>
                          </div>
                        </>
                      )}
                      {currentSegment === 3 && (
                        <>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-400">CI/CD</span>
                            <span className="text-cyan-400 font-mono">Jenkins 2.426</span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-400">Orchestration</span>
                            <span className="text-cyan-400 font-mono">Agent Orchestrator</span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-400">Cache</span>
                            <span className="text-cyan-400 font-mono">Redis 7.0</span>
                          </div>
                        </>
                      )}
                      {currentSegment === 4 && (
                        <>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-400">Streaming</span>
                            <span className="text-purple-400 font-mono">Kafka Events</span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-400">Database</span>
                            <span className="text-purple-400 font-mono">Neo4j 5.15</span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-400">Cache</span>
                            <span className="text-purple-400 font-mono">Redis 7.0</span>
                          </div>
                        </>
                      )}
                      {currentSegment === 5 && (
                        <>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-400">Doc Crawler</span>
                            <span className="text-orange-400 font-mono">Tavily API</span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-400">IaC</span>
                            <span className="text-orange-400 font-mono">Terraform/Pulumi</span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-400">Cloud</span>
                            <span className="text-orange-400 font-mono">GCP/AWS/Azure</span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
            </div>
          )}
        </div>

        {/* Segment Navigation */}
        {!isFullscreen && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="mt-8"
          >
          <div className="bg-slate-800/50 rounded-2xl p-6 border border-slate-700">
            <h3 className="text-sm font-semibold text-slate-400 mb-4 uppercase tracking-wider">
              Demo Segments
            </h3>
            <div className="grid grid-cols-7 gap-4">
              {demoSegments.map((seg, idx) => {
                const SegIcon = seg.icon;
                const isActive = idx === currentSegment;
                const isCompleted = idx < currentSegment;

                return (
                  <button
                    key={seg.id}
                    onClick={() => handleSegmentClick(idx)}
                    className={`
                      relative group rounded-xl p-4 border-2 transition-all duration-300
                      ${isActive 
                        ? `border-${seg.color}-500 bg-${seg.color}-500/10` 
                        : isCompleted
                        ? 'border-green-500/30 bg-green-500/5'
                        : 'border-slate-700 bg-slate-800/30 hover:border-slate-600'
                      }
                    `}
                  >
                    <div className="flex flex-col items-center gap-3">
                      <div className={`
                        h-12 w-12 rounded-lg flex items-center justify-center transition-all
                        ${isActive 
                          ? `bg-${seg.color}-500/20 border-2 border-${seg.color}-500/50` 
                          : isCompleted
                          ? 'bg-green-500/20 border-2 border-green-500/50'
                          : 'bg-slate-700/50 border-2 border-slate-600/50 group-hover:bg-slate-700'
                        }
                      `}>
                        {isCompleted ? (
                          <CheckCircle className="h-6 w-6 text-green-400" />
                        ) : (
                          <SegIcon className={`h-6 w-6 ${isActive ? `text-${seg.color}-400` : 'text-slate-400'}`} />
                        )}
                      </div>
                      <div className="text-center">
                        <div className={`text-xs font-semibold mb-1 ${isActive ? 'text-white' : 'text-slate-400'}`}>
                          {seg.title}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {seg.duration}s
                        </div>
                      </div>
                    </div>

                    {/* Progress indicator */}
                    {isActive && (
                      <motion.div
                        className={`absolute bottom-0 left-0 h-1 bg-${seg.color}-400 rounded-b-lg`}
                        initial={{ width: '0%' }}
                        animate={{ width: `${segmentProgress}%` }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
