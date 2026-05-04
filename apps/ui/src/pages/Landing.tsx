import { motion } from 'framer-motion';
import { 
  Bot, 
  Zap, 
  Network, 
  GitBranch, 
  Shield, 
  Activity,
  Cloud,
  Database,
  Terminal,
  Code,
  Workflow,
  Rocket,
  Users,
  Github,
  Star,
  ChevronRight,
  CheckCircle,
  ArrowRight,
  Cpu,
  Boxes,
  Cable,
  Sparkles,
  TrendingUp,
  Lock,
  Eye,
  BarChart3,
  FileCode,
  Braces,
  Layers,
  Server,
  Play,
  Globe,
  MessageSquare,
  GitGraph,
  ScanSearch,
  FolderGit2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { useNavigate } from 'react-router-dom';
import ChatPageDemo from '@/components/landing/ChatPageDemo';
import DashboardPipelineDemo from '@/components/landing/DashboardPipelineDemo';
import IntegrationsPageDemo from '@/components/landing/IntegrationsPageDemo';
import DashboardMetricsDemo from '@/components/landing/DashboardMetricsDemo';
import { ArchitectureDiagramDemo } from '@/components/landing/ArchitectureDiagramDemo';

const fadeInUp = {
  hidden: { opacity: 0, y: 60 },
  visible: { opacity: 1, y: 0 }
};

const stagger = {
  visible: {
    transition: {
      staggerChildren: 0.1
    }
  }
};

const scaleIn = {
  hidden: { scale: 0.8, opacity: 0 },
  visible: { scale: 1, opacity: 1 }
};

export default function Landing() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
      {/* Navigation Bar */}
      <motion.nav 
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        className="fixed top-0 w-full z-50 bg-slate-950/80 backdrop-blur-lg border-b border-slate-800"
      >
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot className="h-8 w-8 text-blue-500" />
            <span className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">
              CallistoAI
            </span>
          </div>
          <div className="hidden md:flex items-center gap-8">
            <a href="#features" className="text-slate-300 hover:text-white transition">Features</a>
            <a href="#advanced" className="text-slate-300 hover:text-white transition">Advanced</a>
            <a href="#how-it-works" className="text-slate-300 hover:text-white transition">How It Works</a>
            <a href="#toolkit" className="text-slate-300 hover:text-white transition">MCP Toolkit</a>
            <a href="#testing" className="text-slate-300 hover:text-white transition">Testing</a>
            <a href="#open-source" className="text-slate-300 hover:text-white transition">Open Source</a>
            <Button onClick={() => navigate('/demoVideo')} variant="outline" className="border-purple-500/50 text-purple-400 hover:bg-purple-500/10">
              <Play className="mr-2 h-4 w-4" />
              Demo Video
            </Button>
            <Button onClick={() => navigate('/e2e-demo')} variant="outline" className="border-cyan-500/50 text-cyan-400 hover:bg-cyan-500/10">
              <Rocket className="mr-2 h-4 w-4" />
              Full E2E Demo
            </Button>
            <Button onClick={() => navigate('/dashboard')} variant="default" className="bg-blue-600 hover:bg-blue-700">
              Get Started <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </div>
      </motion.nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 px-6 overflow-hidden">
        {/* Animated Background Grid */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_80%_50%_at_50%_0%,#000_70%,transparent_110%)]" />
        
        <motion.div
          initial="hidden"
          animate="visible"
          variants={stagger}
          className="container mx-auto text-center relative z-10"
        >
          <motion.div variants={fadeInUp} className="mb-6">
            <Badge variant="secondary" className="px-4 py-2 text-sm bg-green-500/10 text-green-400 border-green-500/20">
              <Github className="h-4 w-4 mr-2 inline" />
              100% Open Source • Community Driven
            </Badge>
          </motion.div>
          
          <motion.h1 
            variants={fadeInUp}
            className="text-5xl md:text-7xl font-bold mb-4 text-white leading-tight"
          >
            The Open Source
            <br />
            <span className="bg-gradient-to-r from-green-400 via-blue-400 to-cyan-400 bg-clip-text text-transparent">
              AI-Powered CI/CD Platform
            </span>
          </motion.h1>

          <motion.p 
            variants={fadeInUp}
            className="text-lg md:text-xl text-slate-300 mb-4 max-w-4xl mx-auto leading-relaxed"
          >
            <span className="text-green-400 font-semibold">Free. Transparent. Community-Owned.</span> CallistoAI brings 
            enterprise-grade AI orchestration to open source. Build smarter pipelines with fully auditable agents, complete 
            control, and zero vendor lock-in.
          </motion.p>

          <motion.p 
            variants={fadeInUp}
            className="text-base text-slate-400 mb-12 max-w-3xl mx-auto"
          >
            Fork it. Modify it. Deploy it. The code is yours. Powered by <span className="text-blue-400">Neo4j GraphRAG</span>, 
            <span className="text-cyan-400"> Kafka streaming</span>, and <span className="text-purple-400">agentic AI</span>.
          </motion.p>
          
          <motion.div 
            variants={fadeInUp}
            className="flex flex-col sm:flex-row gap-4 justify-center items-center"
          >
            <Button 
              size="lg" 
              onClick={() => navigate('/dashboard')}
              className="bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white px-8 py-6 text-lg"
            >
              <Rocket className="mr-2 h-5 w-5" />
              Launch Dashboard
            </Button>
            <Button 
              size="lg" 
              variant="outline"
              onClick={() => window.open('https://github.com/Ibrahim77890/CallistoAI', '_blank')}
              className="border-slate-700 text-slate-300 hover:bg-slate-800 px-8 py-6 text-lg"
            >
              <Github className="mr-2 h-5 w-5" />
              View on GitHub
            </Button>
          </motion.div>

          {/* Chat Page Demo - Agentic CI/CD Pipeline */}
          <motion.div 
            variants={scaleIn}
            className="mt-16 rounded-xl overflow-hidden border border-slate-800 shadow-2xl"
            style={{ height: '700px' }}
          >
            <ChatPageDemo />
          </motion.div>

          {/* Stats */}
          <motion.div 
            variants={stagger}
            className="grid grid-cols-2 md:grid-cols-4 gap-8 mt-16"
          >
            {[
              { label: 'Open Source', value: '100%', icon: Github, color: 'green' },
              { label: 'MCP Tools', value: '38+', icon: Boxes, color: 'blue' },
              { label: 'AI Agents', value: '6', icon: Bot, color: 'cyan' },
              { label: 'Integrations', value: '18+', icon: Cable, color: 'purple' }
            ].map((stat, i) => (
              <motion.div key={i} variants={fadeInUp} className="text-center">
                <stat.icon className={`h-8 w-8 mx-auto mb-2 text-${stat.color}-400`} />
                <div className="text-4xl font-bold text-white mb-1">{stat.value}</div>
                <div className="text-sm text-slate-400">{stat.label}</div>
              </motion.div>
            ))}
          </motion.div>

          {/* Open Source Highlights */}
          <motion.div 
            variants={stagger}
            className="mt-20 grid md:grid-cols-3 gap-6"
          >
            {[
              {
                icon: Github,
                title: 'MIT Licensed',
                description: 'Complete source code available. Use, modify, and distribute freely under the MIT license.',
                feature: 'github.com/Ibrahim77890/CallistoAI'
              },
              {
                icon: Eye,
                title: 'Full Transparency',
                description: 'Every agent decision is logged and auditable. See exactly what your CI/CD pipeline is doing.',
                feature: 'Complete audit trails'
              },
              {
                icon: Users,
                title: 'Community Driven',
                description: 'Contribute features, report bugs, and help shape the future of open-source CI/CD.',
                feature: 'Join our community'
              }
            ].map((item, i) => (
              <motion.div key={i} variants={fadeInUp}>
                <Card className="bg-gradient-to-br from-green-500/10 to-transparent border-green-500/30 h-full">
                  <CardHeader>
                    <item.icon className="h-10 w-10 text-green-400 mb-3" />
                    <CardTitle className="text-white text-lg">{item.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-slate-400 text-sm">{item.description}</p>
                    <Badge variant="outline" className="border-green-500/50 text-green-400 bg-green-500/5">
                      {item.feature}
                    </Badge>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        </motion.div>
      </section>

      {/* Key Features Section */}
      <section id="features" className="py-20 px-6 bg-slate-900/50">
        <div className="container mx-auto">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="text-center mb-16"
          >
            <motion.h2 variants={fadeInUp} className="text-4xl md:text-5xl font-bold text-white mb-4">
              Revolutionary Features
            </motion.h2>
            <motion.p variants={fadeInUp} className="text-xl text-slate-400 max-w-2xl mx-auto">
              Built for modern DevOps teams who demand intelligence, not just automation
            </motion.p>
          </motion.div>

          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="grid md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {[
              {
                icon: Bot,
                title: 'Agentic Orchestration',
                description: 'AI-powered agents autonomously manage build, test, and deployment phases. Each agent reasons, adapts, and makes intelligent decisions in real-time.',
                color: 'blue'
              },
              {
                icon: Network,
                title: 'GraphRAG Intelligence',
                description: 'Neo4j-powered graph database models your entire ecosystem. Query dependencies, analyze impact, detect circular dependencies, and predict failures.',
                color: 'cyan'
              },
              {
                icon: Zap,
                title: 'Real-Time Event Streaming',
                description: 'Kafka-based event architecture ensures millisecond latency. Watch builds progress live, receive instant notifications, and stream logs in real-time.',
                color: 'yellow'
              },
              {
                icon: Database,
                title: 'Intelligent Caching',
                description: 'Redis-powered caching prevents redundant builds. Hash-based artifact detection saves hours of compute time and accelerates deployments.',
                color: 'red'
              },
              {
                icon: Cloud,
                title: 'Cloud Integrations',
                description: 'Tavily API-powered documentation crawler extracts CLI commands, API endpoints, and auto-generates IaC templates for GCP, AWS, Azure, and more.',
                color: 'purple'
              },
              {
                icon: Terminal,
                title: 'MCP Toolkit',
                description: '32 Model Context Protocol tools across Jenkins, Neo4j, Kafka, and Redis. Full programmatic control via standardized interfaces.',
                color: 'green'
              }
            ].map((feature, i) => (
              <motion.div key={i} variants={scaleIn}>
                <Card className="bg-slate-800/50 border-slate-700 hover:border-slate-600 transition-all duration-300 hover:shadow-xl hover:shadow-blue-500/10 h-full">
                  <CardHeader>
                    <div className={`h-12 w-12 rounded-lg bg-${feature.color}-500/10 flex items-center justify-center mb-4`}>
                      <feature.icon className={`h-6 w-6 text-${feature.color}-400`} />
                    </div>
                    <CardTitle className="text-white text-xl">{feature.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-slate-400 text-base leading-relaxed">
                      {feature.description}
                    </CardDescription>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Advanced Capabilities Section */}
      <section id="advanced" className="py-20 px-6 bg-slate-950/70">
        <div className="container mx-auto">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="text-center mb-16"
          >
            <motion.div variants={fadeInUp} className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-purple-500/10 border border-purple-500/30 mb-6">
              <Sparkles className="h-4 w-4 text-purple-400" />
              <span className="text-purple-300 text-sm font-medium">Freshly Shipped</span>
            </motion.div>
            <motion.h2 variants={fadeInUp} className="text-4xl md:text-5xl font-bold text-white mb-4">
              Advanced Capabilities
            </motion.h2>
            <motion.p variants={fadeInUp} className="text-xl text-slate-400 max-w-2xl mx-auto">
              Next-generation intelligence — from code graph analysis to autonomous architecture detection
            </motion.p>
          </motion.div>

          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-20"
          >
            {[
              {
                icon: GitGraph,
                title: 'Code Dependency Graph',
                description: 'Automatically scans every downloaded project to build a file-level dependency graph in Neo4j. Topological sort reveals safe build order; DFS cycle detection catches circular imports before they break CI.',
                color: 'blue',
                badge: 'BFS + DFS'
              },
              {
                icon: ScanSearch,
                title: 'Architecture Detection',
                description: 'Analyses project signals with a max-heap scoring engine — multiple Dockerfiles, serverless manifests, Kafka deps, vector DB clients — then confirms the top candidate with LLM reasoning and maps it to a deployment strategy.',
                color: 'cyan',
                badge: 'Max-Heap Scoring'
              },
              {
                icon: Globe,
                title: 'Language-Agnostic Platform',
                description: 'Detects primary and secondary languages, package managers (npm, pip, maven, cargo, go modules), and frameworks from file extensions and dependency files alone — no configuration required.',
                color: 'green',
                badge: '13+ Languages'
              },
              {
                icon: MessageSquare,
                title: 'Streaming Context Chat',
                description: 'SSE-based streaming chat with sliding window memory stored in Redis and Neo4j. Every message is project-linked, so the AI always has full codebase and deployment context.',
                color: 'purple',
                badge: 'SSE Streaming'
              },
              {
                icon: FolderGit2,
                title: 'Smart Project Download',
                description: 'Clone from GitHub, GitLab, BitBucket, or Azure DevOps. LLM infers platform from URL, decrypts stored credentials, and triggers code graph + architecture scan automatically on completion.',
                color: 'yellow',
                badge: 'Multi-Platform'
              },
              {
                icon: Cpu,
                title: 'Rehabilitate Agent',
                description: 'Six MCP tools let the agent rewrite its own instruction graph, blacklist bad execution paths, and replay successful runs — a self-improving feedback loop with traceable reasoning.',
                color: 'red',
                badge: 'Self-Improving'
              }
            ].map((feature, i) => (
              <motion.div key={i} variants={scaleIn}>
                <Card className="bg-slate-800/50 border-slate-700 hover:border-purple-500/50 transition-all duration-300 hover:shadow-xl hover:shadow-purple-500/10 h-full relative overflow-hidden">
                  <div className="absolute top-3 right-3">
                    <Badge variant="outline" className="text-xs border-slate-600 text-slate-400">{feature.badge}</Badge>
                  </div>
                  <CardHeader>
                    <div className={`h-12 w-12 rounded-lg bg-${feature.color}-500/10 flex items-center justify-center mb-4`}>
                      <feature.icon className={`h-6 w-6 text-${feature.color}-400`} />
                    </div>
                    <CardTitle className="text-white text-xl pr-16">{feature.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-slate-400 text-base leading-relaxed">
                      {feature.description}
                    </CardDescription>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>

          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="text-center mb-10"
          >
            <motion.h3 variants={fadeInUp} className="text-2xl md:text-3xl font-bold text-white mb-2">
              See It In Action
            </motion.h3>
            <motion.p variants={fadeInUp} className="text-slate-400">
              Watch how each capability works end-to-end
            </motion.p>
          </motion.div>

          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="grid md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {[
              { title: 'Code Graph Scan', subtitle: 'BFS traversal → Neo4j dependency graph', color: 'from-blue-900/60 to-blue-800/30', icon: GitGraph },
              { title: 'Architecture Detection', subtitle: 'Signal scoring → LLM confirmation → CI/CD strategy', color: 'from-cyan-900/60 to-cyan-800/30', icon: ScanSearch },
              { title: 'Language Detection', subtitle: 'Extension analysis → framework fingerprinting', color: 'from-green-900/60 to-green-800/30', icon: Globe },
              { title: 'Streaming Chat', subtitle: 'SSE real-time responses with project context', color: 'from-purple-900/60 to-purple-800/30', icon: MessageSquare },
              { title: 'Smart Download', subtitle: 'LLM credential inference + auto-scan pipeline', color: 'from-yellow-900/60 to-yellow-800/30', icon: FolderGit2 },
              { title: 'Rehabilitate Agent', subtitle: 'Self-rewriting instruction graph via MCP tools', color: 'from-red-900/60 to-red-800/30', icon: Cpu },
            ].map((demo, i) => (
              <motion.div key={i} variants={scaleIn}>
                <div className={`relative rounded-xl bg-gradient-to-br ${demo.color} border border-slate-700 aspect-video flex flex-col items-center justify-center gap-3 cursor-pointer group hover:border-slate-500 transition-all duration-300`}
                  onClick={() => navigate('/demoVideo')}>
                  <div className="h-14 w-14 rounded-full bg-white/10 border border-white/20 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                    <Play className="h-6 w-6 text-white ml-0.5" />
                  </div>
                  <demo.icon className="h-5 w-5 text-slate-400" />
                  <div className="text-center px-4">
                    <div className="text-white font-semibold text-sm">{demo.title}</div>
                    <div className="text-slate-400 text-xs mt-1">{demo.subtitle}</div>
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-20 px-6">
        <div className="container mx-auto">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="text-center mb-16"
          >
            <motion.h2 variants={fadeInUp} className="text-4xl md:text-5xl font-bold text-white mb-4">
              How It Works
            </motion.h2>
            <motion.p variants={fadeInUp} className="text-xl text-slate-400 max-w-2xl mx-auto">
              From conversation to deployment in four intelligent steps
            </motion.p>
          </motion.div>

          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="grid md:grid-cols-2 lg:grid-cols-4 gap-8"
          >
            {[
              {
                step: '01',
                icon: Workflow,
                title: 'Conversational Intent',
                description: 'Chat or CLI: "Deploy API service to staging". The Agent Orchestrator understands natural language and interprets your goal.'
              },
              {
                step: '02',
                icon: Network,
                title: 'GraphRAG Analysis',
                description: 'Queries Neo4j for dependencies, recent failures, deployment history, and impact analysis. Builds context-aware execution plan.'
              },
              {
                step: '03',
                icon: Bot,
                title: 'Agent Orchestration',
                description: 'Dispatches tasks to BuildAgent, TestAgent, and DeployAgent via Kafka. Each agent executes autonomously and reports progress.'
              },
              {
                step: '04',
                icon: CheckCircle,
                title: 'Adaptive Execution',
                description: 'Monitors in real-time. On failure, agents can retry, rollback, or request human intervention. All decisions are logged and auditable.'
              }
            ].map((step, i) => (
              <motion.div key={i} variants={fadeInUp} className="relative">
                <div className="text-6xl font-bold text-slate-800 mb-4">{step.step}</div>
                <div className="h-14 w-14 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center mb-4">
                  <step.icon className="h-7 w-7 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-white mb-3">{step.title}</h3>
                <p className="text-slate-400 leading-relaxed">{step.description}</p>
                {i < 3 && (
                  <ChevronRight className="hidden lg:block absolute -right-4 top-20 h-8 w-8 text-slate-700" />
                )}
              </motion.div>
            ))}
          </motion.div>

          {/* Video Placeholder */}
          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={scaleIn}
            className="mt-16 rounded-xl overflow-hidden border border-slate-800 shadow-2xl"
            style={{ height: '700px' }}
          >
            <DashboardPipelineDemo />
          </motion.div>
        </div>
      </section>

      {/* Architecture Section */}
      <section className="py-20 px-6 bg-slate-900/50">
        <div className="container mx-auto">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="text-center mb-16"
          >
            <motion.h2 variants={fadeInUp} className="text-4xl md:text-5xl font-bold text-white mb-4">
              System Architecture
            </motion.h2>
            <motion.p variants={fadeInUp} className="text-xl text-slate-400 max-w-2xl mx-auto">
              Built on battle-tested infrastructure with modern AI capabilities
            </motion.p>
          </motion.div>

          <Tabs defaultValue="overview" className="w-full">
            <TabsList className="grid w-full max-w-2xl mx-auto grid-cols-4 bg-slate-800">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="agents">Agents</TabsTrigger>
              <TabsTrigger value="data">Data Layer</TabsTrigger>
              <TabsTrigger value="infra">Infrastructure</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="mt-8">
              <motion.div 
                initial="hidden"
                animate="visible"
                variants={fadeInUp}
                className="bg-slate-800/50 border border-slate-700 rounded-xl p-8"
              >
                <div className="grid md:grid-cols-3 gap-8">
                  <div className="text-center">
                    <Layers className="h-12 w-12 text-blue-400 mx-auto mb-4" />
                    <h4 className="text-lg font-semibold text-white mb-2">Agent Orchestrator</h4>
                    <p className="text-slate-400 text-sm">Central intelligence coordinating all subsystems and making LLM-powered decisions</p>
                  </div>
                  <div className="text-center">
                    <Cpu className="h-12 w-12 text-cyan-400 mx-auto mb-4" />
                    <h4 className="text-lg font-semibold text-white mb-2">Worker Agents</h4>
                    <p className="text-slate-400 text-sm">Specialized agents for build, test, and deploy with autonomous execution</p>
                  </div>
                  <div className="text-center">
                    <Database className="h-12 w-12 text-purple-400 mx-auto mb-4" />
                    <h4 className="text-lg font-semibold text-white mb-2">Graph Intelligence</h4>
                    <p className="text-slate-400 text-sm">Neo4j models relationships, dependencies, and historical patterns</p>
                  </div>
                </div>
                <div className="mt-8 rounded-xl overflow-hidden border border-slate-800 shadow-2xl" style={{ height: '800px' }}>
                  <ArchitectureDiagramDemo />
                </div>
              </motion.div>
            </TabsContent>

            <TabsContent value="agents" className="mt-8">
              <motion.div 
                initial="hidden"
                animate="visible"
                variants={stagger}
                className="grid md:grid-cols-3 gap-6"
              >
                {[
                  {
                    name: 'BuildAgent',
                    icon: Code,
                    description: 'Listens for build_task events, checks Redis cache, triggers Jenkins builds, publishes status updates',
                    capabilities: ['Hash-based caching', 'Parallel builds', 'Failure recovery']
                  },
                  {
                    name: 'TestAgent',
                    icon: CheckCircle,
                    description: 'Subscribes to test_task, retrieves test data from Neo4j, executes validation workflows',
                    capabilities: ['Smart test selection', 'Coverage analysis', 'Result aggregation']
                  },
                  {
                    name: 'DeployAgent',
                    icon: Rocket,
                    description: 'Dependency-aware deployment execution with automatic rollback capabilities',
                    capabilities: ['Blue-green deploy', 'Canary releases', 'Auto-rollback']
                  }
                ].map((agent, i) => (
                  <motion.div key={i} variants={fadeInUp}>
                    <Card className="bg-slate-800/50 border-slate-700">
                      <CardHeader>
                        <agent.icon className="h-10 w-10 text-blue-400 mb-3" />
                        <CardTitle className="text-white">{agent.name}</CardTitle>
                        <CardDescription className="text-slate-400">{agent.description}</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          {agent.capabilities.map((cap, j) => (
                            <div key={j} className="flex items-center gap-2 text-sm text-slate-300">
                              <CheckCircle className="h-4 w-4 text-green-400" />
                              {cap}
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </motion.div>
            </TabsContent>

            <TabsContent value="data" className="mt-8">
              <motion.div 
                initial="hidden"
                animate="visible"
                variants={stagger}
                className="grid md:grid-cols-2 gap-6"
              >
                {[
                  {
                    name: 'Neo4j GraphDB',
                    icon: Network,
                    color: 'blue',
                    features: [
                      'Dependency graphs with DEPENDS_ON relationships',
                      'Deployment history and rollback tracking',
                      'Failure pattern analysis',
                      'Risk scoring and impact analysis',
                      'Full audit trail',
                      'GraphRAG-powered querying'
                    ]
                  },
                  {
                    name: 'Redis Cache',
                    icon: Database,
                    color: 'red',
                    features: [
                      'Artifact hash storage',
                      'Build result caching',
                      'Session management',
                      'Queue depth tracking',
                      'Worker health status',
                      'Real-time metrics'
                    ]
                  }
                ].map((db, i) => (
                  <motion.div key={i} variants={fadeInUp}>
                    <Card className="bg-slate-800/50 border-slate-700">
                      <CardHeader>
                        <db.icon className={`h-10 w-10 text-${db.color}-400 mb-3`} />
                        <CardTitle className="text-white">{db.name}</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ul className="space-y-2">
                          {db.features.map((feature, j) => (
                            <li key={j} className="flex items-start gap-2 text-sm text-slate-300">
                              <ChevronRight className="h-4 w-4 text-slate-500 mt-0.5 flex-shrink-0" />
                              <span>{feature}</span>
                            </li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </motion.div>
            </TabsContent>

            <TabsContent value="infra" className="mt-8">
              <motion.div 
                initial="hidden"
                animate="visible"
                variants={stagger}
                className="grid md:grid-cols-3 gap-6"
              >
                {[
                  {
                    name: 'Kafka',
                    icon: Cable,
                    description: 'Event streaming backbone',
                    topics: ['build_task', 'test_task', 'deploy_task', 'audit_event', 'build_events']
                  },
                  {
                    name: 'Jenkins',
                    icon: GitBranch,
                    description: 'Build automation engine',
                    features: ['Auto-job creation', '8-stage pipelines', 'Artifact management']
                  },
                  {
                    name: 'Docker',
                    icon: Boxes,
                    description: 'Container orchestration',
                    features: ['Multi-stage builds', 'Service isolation', 'Easy deployment']
                  }
                ].map((infra, i) => (
                  <motion.div key={i} variants={fadeInUp}>
                    <Card className="bg-slate-800/50 border-slate-700">
                      <CardHeader>
                        <infra.icon className="h-10 w-10 text-cyan-400 mb-3" />
                        <CardTitle className="text-white">{infra.name}</CardTitle>
                        <CardDescription className="text-slate-400">{infra.description}</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-1">
                          {(infra.topics || infra.features)?.map((item, j) => (
                            <Badge key={j} variant="secondary" className="mr-2 mb-2 bg-slate-700/50">
                              {item}
                            </Badge>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </motion.div>
            </TabsContent>
          </Tabs>
        </div>
      </section>

      {/* MCP Toolkit Section */}
      <section id="toolkit" className="py-20 px-6">
        <div className="container mx-auto">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="text-center mb-16"
          >
            <motion.h2 variants={fadeInUp} className="text-4xl md:text-5xl font-bold text-white mb-4">
              MCP Toolkit
            </motion.h2>
            <motion.p variants={fadeInUp} className="text-xl text-slate-400 max-w-2xl mx-auto">
              32 Model Context Protocol tools for programmatic control of your entire CI/CD infrastructure
            </motion.p>
          </motion.div>

          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="grid md:grid-cols-2 lg:grid-cols-4 gap-6"
          >
            {[
              {
                category: 'Jenkins',
                count: 12,
                icon: GitBranch,
                color: 'blue',
                tools: [
                  'trigger_build',
                  'get_build_status',
                  'get_build_logs',
                  'cancel_build',
                  'list_jobs',
                  'get_job_config',
                  'get_build_artifacts',
                  'replay_build'
                ]
              },
              {
                category: 'Neo4j GraphRAG',
                count: 10,
                icon: Network,
                color: 'cyan',
                tools: [
                  'query_dependency_graph',
                  'analyze_failure_patterns',
                  'find_circular_dependencies',
                  'get_service_metadata',
                  'find_similar_failures',
                  'get_dependency_impact',
                  'store_build_result'
                ]
              },
              {
                category: 'Kafka',
                count: 6,
                icon: Activity,
                color: 'purple',
                tools: [
                  'publish_build_task',
                  'publish_test_task',
                  'get_worker_status',
                  'get_task_queue_depth',
                  'get_recent_build_events',
                  'get_task_status'
                ]
              },
              {
                category: 'Redis',
                count: 4,
                icon: Database,
                color: 'red',
                tools: [
                  'check_build_cache',
                  'get_build_status_from_cache',
                  'invalidate_cache',
                  'get_cache_statistics'
                ]
              }
            ].map((toolkit, i) => (
              <motion.div key={i} variants={scaleIn}>
                <Card className="bg-slate-800/50 border-slate-700 hover:border-slate-600 transition-all h-full">
                  <CardHeader>
                    <div className="flex items-center justify-between mb-4">
                      <toolkit.icon className={`h-8 w-8 text-${toolkit.color}-400`} />
                      <Badge className={`bg-${toolkit.color}-500/10 text-${toolkit.color}-400`}>
                        {toolkit.count} tools
                      </Badge>
                    </div>
                    <CardTitle className="text-white">{toolkit.category}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {toolkit.tools.map((tool, j) => (
                        <div key={j} className="flex items-center gap-2 text-sm text-slate-400">
                          <Terminal className="h-3 w-3 text-slate-600" />
                          <code className="text-xs">{tool}</code>
                        </div>
                      ))}
                      {toolkit.count > toolkit.tools.length && (
                        <div className="text-xs text-slate-500 pt-2">
                          +{toolkit.count - toolkit.tools.length} more tools
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>

          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeInUp}
            className="mt-12 text-center"
          >
            <Button onClick={() => navigate('/mcp-toolkit')} size="lg" variant="outline" className="border-slate-700 hover:bg-slate-800">
              Explore Full Toolkit <ChevronRight className="ml-2 h-4 w-4" />
            </Button>
          </motion.div>
        </div>
      </section>

      {/* Integrations Section */}
      <section className="py-20 px-6 bg-slate-900/50">
        <div className="container mx-auto">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="text-center mb-16"
          >
            <motion.h2 variants={fadeInUp} className="text-4xl md:text-5xl font-bold text-white mb-4">
              Cloud Integrations & IaC
            </motion.h2>
            <motion.p variants={fadeInUp} className="text-xl text-slate-400 max-w-2xl mx-auto">
              Crawl documentation, extract commands, and auto-generate infrastructure code
            </motion.p>
          </motion.div>

          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="grid md:grid-cols-2 gap-8"
          >
            <motion.div variants={fadeInUp}>
              <Card className="bg-slate-800/50 border-slate-700">
                <CardHeader>
                  <Cloud className="h-10 w-10 text-blue-400 mb-3" />
                  <CardTitle className="text-white">Documentation Crawler</CardTitle>
                  <CardDescription className="text-slate-400">
                    Tavily API-powered intelligent documentation extraction
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-3">
                    {[
                      'Crawl any cloud provider documentation',
                      'Extract CLI commands and API endpoints',
                      'Identify authentication flows',
                      'Store in Neo4j graph for querying',
                      'Real-time processing with background workers'
                    ].map((feature, i) => (
                      <li key={i} className="flex items-start gap-2 text-slate-300">
                        <CheckCircle className="h-5 w-5 text-green-400 mt-0.5 flex-shrink-0" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div variants={fadeInUp}>
              <Card className="bg-slate-800/50 border-slate-700">
                <CardHeader>
                  <FileCode className="h-10 w-10 text-cyan-400 mb-3" />
                  <CardTitle className="text-white">IaC Generator</CardTitle>
                  <CardDescription className="text-slate-400">
                    Auto-generate infrastructure code from documentation
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div>
                      <h4 className="text-white font-medium mb-2">Supported Formats:</h4>
                      <div className="flex flex-wrap gap-2">
                        {['Terraform', 'Pulumi', 'CloudFormation', 'Kubernetes', 'Docker Compose'].map((format, i) => (
                          <Badge key={i} variant="secondary" className="bg-slate-700/50">
                            {format}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <Separator className="bg-slate-700" />
                    <div>
                      <h4 className="text-white font-medium mb-2">Cloud Providers:</h4>
                      <div className="flex flex-wrap gap-2">
                        {['AWS', 'GCP', 'Azure', 'DigitalOcean', 'Heroku'].map((provider, i) => (
                          <Badge key={i} variant="outline" className="border-slate-600 text-slate-300">
                            {provider}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </motion.div>

          {/* Video Placeholder */}
          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={scaleIn}
            className="mt-12 rounded-xl overflow-hidden border border-slate-800 shadow-2xl"
            style={{ height: '650px' }}
          >
            <IntegrationsPageDemo />
          </motion.div>
        </div>
      </section>

      {/* Real-time Dashboard Preview */}
      <section className="py-20 px-6">
        <div className="container mx-auto">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="text-center mb-16"
          >
            <motion.h2 variants={fadeInUp} className="text-4xl md:text-5xl font-bold text-white mb-4">
              Real-Time Dashboard
            </motion.h2>
            <motion.p variants={fadeInUp} className="text-xl text-slate-400 max-w-2xl mx-auto">
              Monitor everything that matters with live metrics and intelligent insights
            </motion.p>
          </motion.div>

          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="grid md:grid-cols-3 gap-6"
          >
            {[
              {
                icon: Activity,
                title: 'System Health',
                description: 'Live monitoring of Kafka, Redis, Neo4j, and Jenkins with real-time status updates'
              },
              {
                icon: BarChart3,
                title: 'Build Analytics',
                description: 'Success rates, build times, failure patterns, and performance trends'
              },
              {
                icon: Eye,
                title: 'Pipeline Visualization',
                description: '6-stage pipeline view with live progress tracking and log streaming'
              },
              {
                icon: Network,
                title: 'Dependency Graphs',
                description: 'Interactive Neo4j visualizations showing service relationships and impact'
              },
              {
                icon: TrendingUp,
                title: 'Resource Metrics',
                description: 'CPU, memory, queue depth, worker status, and cache hit rates'
              },
              {
                icon: Shield,
                title: 'Audit Logs',
                description: 'Complete decision trail with agent actions and system events'
              }
            ].map((feature, i) => (
              <motion.div key={i} variants={scaleIn}>
                <Card className="bg-slate-800/50 border-slate-700 hover:shadow-lg hover:shadow-blue-500/10 transition-all">
                  <CardHeader>
                    <feature.icon className="h-10 w-10 text-blue-400 mb-3" />
                    <CardTitle className="text-white">{feature.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-slate-400">
                      {feature.description}
                    </CardDescription>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>

          {/* Dashboard Metrics Demo */}
          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={scaleIn}
            className="mt-12 rounded-xl overflow-hidden border border-slate-800 shadow-2xl"
            style={{ height: '650px' }}
          >
            <DashboardMetricsDemo />
          </motion.div>
        </div>
      </section>

      {/* Use Cases Section */}
      <section className="py-20 px-6 bg-slate-900/50">
        <div className="container mx-auto">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="text-center mb-16"
          >
            <motion.h2 variants={fadeInUp} className="text-4xl md:text-5xl font-bold text-white mb-4">
              Built for Modern Teams
            </motion.h2>
            <motion.p variants={fadeInUp} className="text-xl text-slate-400 max-w-2xl mx-auto">
              From startups to enterprises, CallistoAI adapts to your workflow
            </motion.p>
          </motion.div>

          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="grid md:grid-cols-2 gap-8"
          >
            {[
              {
                title: 'Microservices Orchestration',
                description: 'Manage complex service dependencies with graph-based intelligence. Deploy in the right order, rollback safely, and detect circular dependencies automatically.',
                icon: Boxes,
                benefits: ['Dependency-aware deployments', 'Impact analysis', 'Cascading rollbacks']
              },
              {
                title: 'Continuous Deployment at Scale',
                description: 'Deploy hundreds of times per day with confidence. Intelligent caching prevents redundant builds, and AI agents adapt to failures in real-time.',
                icon: Rocket,
                benefits: ['Zero-downtime deploys', 'Canary releases', 'Auto-rollback on failure']
              },
              {
                title: 'Multi-Cloud Infrastructure',
                description: 'Extract deployment commands from any cloud provider documentation and generate IaC templates automatically. Support AWS, GCP, Azure, and more.',
                icon: Cloud,
                benefits: ['Unified interface', 'Auto-generated IaC', 'Cloud-agnostic pipelines']
              },
              {
                title: 'DevOps Automation',
                description: 'Let AI agents handle repetitive tasks. Build, test, deploy, monitor, and respond to incidents automatically with minimal human intervention.',
                icon: Bot,
                benefits: ['Autonomous operations', 'Self-healing pipelines', 'Intelligent retries']
              }
            ].map((useCase, i) => (
              <motion.div key={i} variants={fadeInUp}>
                <Card className="bg-slate-800/50 border-slate-700 h-full">
                  <CardHeader>
                    <useCase.icon className="h-10 w-10 text-blue-400 mb-3" />
                    <CardTitle className="text-white text-xl">{useCase.title}</CardTitle>
                    <CardDescription className="text-slate-400">
                      {useCase.description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {useCase.benefits.map((benefit, j) => (
                        <div key={j} className="flex items-center gap-2 text-sm text-slate-300">
                          <CheckCircle className="h-4 w-4 text-green-400 flex-shrink-0" />
                          {benefit}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Open Source Section */}
      <section id="open-source" className="py-20 px-6 bg-gradient-to-b from-slate-950 via-green-950/20 to-slate-950">
        <div className="container mx-auto">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="text-center mb-16"
          >
            <motion.h2 variants={fadeInUp} className="text-5xl md:text-6xl font-bold mb-4">
              <span className="bg-gradient-to-r from-green-400 via-blue-400 to-cyan-400 bg-clip-text text-transparent">
                Open Source First
              </span>
            </motion.h2>
            <motion.p variants={fadeInUp} className="text-xl text-slate-300 max-w-3xl mx-auto">
              CallistoAI is completely free and open source. No vendor lock-in, no proprietary magic—just pure, transparent AI-powered CI/CD 
              that you control. Fork it, modify it, deploy it to your infrastructure.
            </motion.p>
          </motion.div>

          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12"
          >
            {[
              { icon: Github, label: 'MIT Licensed', description: 'Freedom to use, modify, and redistribute' },
              { icon: Eye, label: 'Fully Auditable', description: 'Every decision logged and transparent' },
              { icon: Lock, label: 'Zero Vendor Lock-in', description: 'Run on your infrastructure' },
              { icon: Users, label: 'Community Driven', description: 'Contribute and shape the future' }
            ].map((feature, i) => (
              <motion.div key={i} variants={scaleIn}>
                <Card className="bg-gradient-to-br from-green-500/10 to-transparent border-green-500/30 h-full">
                  <CardContent className="pt-6">
                    <feature.icon className="h-10 w-10 text-green-400 mb-3" />
                    <div className="font-bold text-white mb-1">{feature.label}</div>
                    <div className="text-sm text-slate-400">{feature.description}</div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>

          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeInUp}
            className="bg-gradient-to-r from-green-500/15 via-blue-500/15 to-cyan-500/15 border border-green-500/30 rounded-xl p-12 text-center"
          >
            <Github className="h-16 w-16 text-green-400 mx-auto mb-6" />
            <h3 className="text-3xl font-bold text-white mb-4">Contribute to the Community</h3>
            <p className="text-slate-300 mb-2 max-w-2xl mx-auto text-lg">
              <span className="text-green-400 font-semibold">Every contribution matters.</span> Whether it's code, documentation, bug reports, or ideas—help us build the best open-source CI/CD platform.
            </p>
            <p className="text-slate-400 mb-8 max-w-2xl mx-auto">
              CallistoAI thrives on community collaboration. Make a pull request, discuss ideas, or help other developers get started.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center mb-8">
              <Button 
                size="lg"
                onClick={() => window.open('https://github.com/Ibrahim77890/CallistoAI', '_blank')}
                className="bg-gradient-to-r from-green-600 to-blue-600 hover:from-green-700 hover:to-blue-700 text-white"
              >
                <Github className="mr-2 h-5 w-5" />
                Fork on GitHub
              </Button>
              <Button 
                size="lg"
                onClick={() => window.open('https://github.com/Ibrahim77890/CallistoAI/blob/main/CONTRIBUTING.md', '_blank')}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Code className="mr-2 h-5 w-5" />
                Contributing Guide
              </Button>
              <Button 
                size="lg"
                variant="outline"
                onClick={() => window.open('https://github.com/Ibrahim77890/CallistoAI/issues', '_blank')}
                className="border-green-500/50 text-green-400 hover:bg-green-500/10"
              >
                Report Issue
              </Button>
            </div>

            <motion.div
              variants={stagger}
              className="grid md:grid-cols-3 gap-6 text-left mt-8 pt-8 border-t border-green-500/20"
            >
              {[
                {
                  title: 'Get Started in 5 Minutes',
                  description: 'Clone the repo, install dependencies, and run the Docker stack. Full documentation included.',
                  icon: Rocket
                },
                {
                  title: 'Deploy On Your Infrastructure',
                  description: 'Docker Compose, Kubernetes, or VPS—CallistoAI runs anywhere. You maintain complete control.',
                  icon: Server
                },
                {
                  title: 'No Telemetry, No Tracking',
                  description: 'Your data stays yours. No cloud dependencies, no analytics collection, no surprises.',
                  icon: Shield
                }
              ].map((item, i) => {
                const ItemIcon = item.icon;
                return (
                  <motion.div key={i} variants={fadeInUp}>
                    <div className="flex gap-4">
                      <ItemIcon className="h-6 w-6 text-green-400 flex-shrink-0 mt-1" />
                      <div>
                        <p className="font-semibold text-white mb-2">{item.title}</p>
                        <p className="text-sm text-slate-400">{item.description}</p>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-20 px-6 bg-slate-900/50">
        <div className="container mx-auto max-w-4xl">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="text-center mb-16"
          >
            <motion.h2 variants={fadeInUp} className="text-4xl md:text-5xl font-bold text-white mb-4">
              Frequently Asked Questions
            </motion.h2>
          </motion.div>

          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="space-y-4"
          >
            {[
              {
                q: 'What makes CallistoAI different from traditional CI/CD tools?',
                a: 'CallistoAI uses AI agents that reason about your infrastructure, not just execute scripts. It models your ecosystem as a graph, enabling intelligent dependency analysis, failure prediction, and adaptive execution. Traditional tools are static; CallistoAI adapts.'
              },
              {
                q: 'Do I need to know how to code to use CallistoAI?',
                a: 'No! CallistoAI features a conversational interface—just describe what you want to deploy, and the Agent Orchestrator will understand and execute. Power users can also use the CLI and MCP toolkit for programmatic control.'
              },
              {
                q: 'How does GraphRAG improve CI/CD?',
                a: 'GraphRAG (Graph Retrieval Augmented Generation) allows CallistoAI to query your deployment history, dependencies, and patterns before making decisions. This enables smarter rollouts, automatic rollback decisions, and detection of circular dependencies.'
              },
              {
                q: 'Is CallistoAI production-ready?',
                a: 'Yes! CallistoAI is built on battle-tested infrastructure (Kafka, Redis, Neo4j, Jenkins) and includes comprehensive error handling, rollback capabilities, and audit logging. Start with staging environments and scale to production.'
              },
              {
                q: 'Can I integrate CallistoAI with my existing tools?',
                a: 'Absolutely! CallistoAI integrates with Jenkins, GitHub, Docker, and can crawl documentation for any cloud provider. The MCP toolkit provides standardized interfaces for custom integrations.'
              },
              {
                q: 'How do I get started?',
                a: 'Clone the repository, run docker-compose up to start all services, and access the dashboard at localhost:8081. Follow the complete setup guide in the documentation for detailed instructions.'
              },
              {
                q: 'Is CallistoAI really free?',
                a: 'Yes! CallistoAI is 100% open source under the MIT license. No hidden costs, no premium tiers. All features are available to everyone.'
              },
              {
                q: 'What are the system requirements?',
                a: 'You need Docker and Docker Compose. CallistoAI runs on Linux, macOS, and Windows. Recommended: 4GB RAM minimum, 8GB for production workloads.'
              }
            ].map((faq, i) => (
              <motion.div key={i} variants={fadeInUp}>
                <Card className="bg-slate-800/50 border-slate-700">
                  <CardHeader>
                    <CardTitle className="text-white text-lg">{faq.q}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-slate-400">{faq.a}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Testing & Quality Assurance */}
      <section id="testing" className="py-20 px-6 bg-slate-900/50">
        <div className="container mx-auto">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="text-center mb-16"
          >
            <motion.div variants={fadeInUp} className="mb-4">
              <Badge variant="secondary" className="px-4 py-2 text-sm bg-purple-500/10 text-purple-400 border-purple-500/20">
                <CheckCircle className="h-4 w-4 mr-2 inline" />
                Research-Grade Testing
              </Badge>
            </motion.div>
            <motion.h2 variants={fadeInUp} className="text-4xl md:text-5xl font-bold text-white mb-6">
              Comprehensive Testing Suite
            </motion.h2>
            <motion.p variants={fadeInUp} className="text-xl text-slate-300 max-w-3xl mx-auto">
              Production-ready quality with 765+ test cases covering functional, non-functional, 
              and AI-specific testing scenarios
            </motion.p>
          </motion.div>

          {/* Testing Stats */}
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="grid md:grid-cols-4 gap-6 mb-16"
          >
            {[
              { label: 'Test Cases', value: '765+', icon: CheckCircle, color: 'green' },
              { label: 'Code Coverage', value: '87%', icon: BarChart3, color: 'blue' },
              { label: 'Test Scenarios', value: '150+', icon: Workflow, color: 'purple' },
              { label: 'Testing Effort', value: '6 Weeks', icon: Activity, color: 'cyan' }
            ].map((stat, i) => (
              <motion.div key={i} variants={scaleIn}>
                <Card className="bg-slate-800/50 border-slate-700 text-center">
                  <CardContent className="pt-6">
                    <stat.icon className={`h-8 w-8 mx-auto mb-3 text-${stat.color}-400`} />
                    <div className={`text-3xl font-bold text-${stat.color}-400 mb-2`}>{stat.value}</div>
                    <div className="text-sm text-slate-400">{stat.label}</div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>

          {/* Testing Categories */}
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="grid md:grid-cols-2 gap-8 mb-12"
          >
            {/* Functional Testing */}
            <motion.div variants={fadeInUp}>
              <Card className="bg-slate-800/50 border-slate-700 h-full">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-white">
                    <Code className="h-5 w-5 text-blue-400" />
                    Functional Testing (550+ tests)
                  </CardTitle>
                  <CardDescription className="text-slate-400">
                    Complete validation of system features and integrations
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {[
                      { name: 'Unit Tests', count: 415, coverage: '90%' },
                      { name: 'Integration Tests', count: 27, coverage: '95%' },
                      { name: 'E2E Tests', count: 8, coverage: '90%' },
                      { name: 'API Tests', count: 100, coverage: '92%' }
                    ].map((test, i) => (
                      <div key={i} className="flex items-center justify-between p-3 bg-slate-900/50 rounded-lg">
                        <div>
                          <div className="text-sm font-medium text-white">{test.name}</div>
                          <div className="text-xs text-slate-400">{test.count} test cases</div>
                        </div>
                        <Badge variant="outline" className="border-green-500/30 text-green-400">
                          {test.coverage}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            {/* Non-Functional Testing */}
            <motion.div variants={fadeInUp}>
              <Card className="bg-slate-800/50 border-slate-700 h-full">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-white">
                    <Activity className="h-5 w-5 text-purple-400" />
                    Non-Functional Testing (215+ tests)
                  </CardTitle>
                  <CardDescription className="text-slate-400">
                    Performance, security, and reliability validation
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {[
                      { name: 'Performance Tests', count: 12, metric: 'P95 < 2s' },
                      { name: 'Security Tests', count: 70, metric: '0 Critical' },
                      { name: 'Reliability Tests', count: 33, metric: '99.9% Uptime' },
                      { name: 'Resource Tests', count: 100, metric: 'CPU < 80%' }
                    ].map((test, i) => (
                      <div key={i} className="flex items-center justify-between p-3 bg-slate-900/50 rounded-lg">
                        <div>
                          <div className="text-sm font-medium text-white">{test.name}</div>
                          <div className="text-xs text-slate-400">{test.count} scenarios</div>
                        </div>
                        <Badge variant="outline" className="border-purple-500/30 text-purple-400">
                          {test.metric}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </motion.div>

          {/* AI-Specific Testing (Unique Feature) */}
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={fadeInUp}
          >
            <Card className="bg-gradient-to-br from-cyan-900/30 to-blue-900/30 border-cyan-700/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-white text-xl">
                  <Sparkles className="h-6 w-6 text-cyan-400" />
                  Agentic AI Testing (95+ tests)
                  <Badge variant="secondary" className="ml-2 bg-cyan-500/10 text-cyan-400 border-cyan-500/20">
                    Novel Approach
                  </Badge>
                </CardTitle>
                <CardDescription className="text-slate-300">
                  First-of-its-kind testing framework for MCP-based agentic systems
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-3 gap-4 mb-6">
                  {[
                    { label: 'Decision Consistency', value: '87%', target: '>80%' },
                    { label: 'Decision Accuracy', value: '92%', target: '>90%' },
                    { label: 'Reasoning Quality', value: '21.3/25', target: '>20' }
                  ].map((metric, i) => (
                    <div key={i} className="bg-slate-900/50 p-4 rounded-lg text-center">
                      <div className="text-2xl font-bold text-cyan-400 mb-1">{metric.value}</div>
                      <div className="text-xs text-slate-400 mb-2">{metric.label}</div>
                      <div className="text-xs text-green-400">Target: {metric.target} ✓</div>
                    </div>
                  ))}
                </div>
                <div className="grid md:grid-cols-2 gap-4">
                  {[
                    { icon: Bot, title: 'Decision Quality', desc: 'Golden dataset validation with 50+ labeled scenarios' },
                    { icon: Network, title: 'Context Retention', desc: 'Memory testing across 5-20 conversation turns' },
                    { icon: Shield, title: 'Safety Testing', desc: 'Hallucination prevention and prompt injection resistance' },
                    { icon: TrendingUp, title: 'Learning Validation', desc: 'Pattern recognition and feedback incorporation' }
                  ].map((item, i) => (
                    <div key={i} className="flex items-start gap-3 p-3 bg-slate-900/30 rounded-lg">
                      <item.icon className="h-5 w-5 text-cyan-400 mt-0.5 flex-shrink-0" />
                      <div>
                        <div className="text-sm font-medium text-white mb-1">{item.title}</div>
                        <div className="text-xs text-slate-400">{item.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Testing Methodology */}
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="mt-12"
          >
            <div className="text-center mb-8">
              <h3 className="text-2xl font-bold text-white mb-2">6-Week Testing Execution Plan</h3>
              <p className="text-slate-400">Systematic approach to production-grade quality assurance</p>
            </div>
            <div className="grid md:grid-cols-3 gap-6">
              {[
                {
                  week: 'Week 1-2',
                  phase: 'Unit Testing',
                  tasks: ['API layer tests', 'MCP server tests', 'Worker tests', 'UI component tests'],
                  color: 'blue'
                },
                {
                  week: 'Week 3-4',
                  phase: 'Integration & Performance',
                  tasks: ['Component integration', 'E2E workflows', 'Load testing', 'Security testing'],
                  color: 'purple'
                },
                {
                  week: 'Week 5-6',
                  phase: 'AI Testing & Validation',
                  tasks: ['Decision quality', 'Context retention', 'Multi-agent coordination', 'Final regression'],
                  color: 'cyan'
                }
              ].map((phase, i) => (
                <motion.div key={i} variants={fadeInUp}>
                  <Card className="bg-slate-800/50 border-slate-700">
                    <CardHeader>
                      <Badge variant="outline" className={`w-fit border-${phase.color}-500/30 text-${phase.color}-400 mb-2`}>
                        {phase.week}
                      </Badge>
                      <CardTitle className="text-white text-lg">{phase.phase}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="space-y-2">
                        {phase.tasks.map((task, j) => (
                          <li key={j} className="flex items-start gap-2 text-sm text-slate-400">
                            <CheckCircle className={`h-4 w-4 mt-0.5 text-${phase.color}-400 flex-shrink-0`} />
                            {task}
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* Research-Ready Documentation */}
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={fadeInUp}
            className="mt-12 text-center"
          >
            <Card className="bg-slate-800/50 border-slate-700">
              <CardContent className="pt-6">
                <FileCode className="h-12 w-12 mx-auto mb-4 text-green-400" />
                <h3 className="text-xl font-bold text-white mb-2">
                  Complete Testing Documentation
                </h3>
                <p className="text-slate-400 mb-4 max-w-2xl mx-auto">
                  Research-grade documentation with experiment templates, statistical analysis guidelines, 
                  and success criteria for academic publication and system validation
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  <Badge variant="outline" className="border-green-500/30 text-green-400">
                    50+ Documentation Pages
                  </Badge>
                  <Badge variant="outline" className="border-blue-500/30 text-blue-400">
                    Test Execution Scripts
                  </Badge>
                  <Badge variant="outline" className="border-purple-500/30 text-purple-400">
                    CI/CD Integration
                  </Badge>
                  <Badge variant="outline" className="border-cyan-500/30 text-cyan-400">
                    Research Templates
                  </Badge>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-20 px-6">
        <div className="container mx-auto">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="bg-gradient-to-r from-blue-600 to-cyan-600 rounded-2xl p-12 text-center relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff0a_1px,transparent_1px),linear-gradient(to_bottom,#ffffff0a_1px,transparent_1px)] bg-[size:2rem_2rem]" />
            <div className="relative z-10">
              <motion.h2 variants={fadeInUp} className="text-4xl md:text-5xl font-bold text-white mb-4">
                Ready to Transform Your CI/CD?
              </motion.h2>
              <motion.p variants={fadeInUp} className="text-xl text-blue-100 mb-8 max-w-2xl mx-auto">
                Join the future of DevOps automation with AI-powered agents and graph intelligence
              </motion.p>
              <motion.div variants={fadeInUp} className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button 
                  size="lg"
                  onClick={() => navigate('/dashboard')}
                  className="bg-white text-blue-600 hover:bg-blue-50 px-8 py-6 text-lg"
                >
                  <Rocket className="mr-2 h-5 w-5" />
                  Launch Dashboard
                </Button>
                <Button 
                  size="lg"
                  variant="outline"
                  onClick={() => window.open('https://github.com/Ibrahim77890/CallistoAI', '_blank')}
                  className="border-white text-white hover:bg-white/10 px-8 py-6 text-lg"
                >
                  <Github className="mr-2 h-5 w-5" />
                  View on GitHub
                </Button>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-950 border-t border-slate-800 py-12 px-6">
        <div className="container mx-auto">
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Bot className="h-6 w-6 text-blue-500" />
                <span className="font-bold text-white">CallistoAI</span>
              </div>
              <p className="text-slate-400 text-sm">
                Open-source agentic CI/CD platform powered by AI and GraphRAG
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-white mb-3">Product</h4>
              <ul className="space-y-2 text-sm text-slate-400">
                <li><a href="#features" className="hover:text-white transition">Features</a></li>
                <li><a href="#how-it-works" className="hover:text-white transition">How It Works</a></li>
                <li><a href="#toolkit" className="hover:text-white transition">MCP Toolkit</a></li>
                <li><a onClick={() => navigate('/dashboard')} className="hover:text-white transition cursor-pointer">Dashboard</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-white mb-3">Resources</h4>
              <ul className="space-y-2 text-sm text-slate-400">
                <li><a onClick={() => navigate('/user-guide')} className="hover:text-white transition cursor-pointer">Documentation</a></li>
                <li><a href="#testing" className="hover:text-white transition">Testing Plan</a></li>
                <li><a href="#" className="hover:text-white transition">API Reference</a></li>
                <li><a href="#" className="hover:text-white transition">Examples</a></li>
                <li><a href="#open-source" className="hover:text-white transition">Contribute</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-white mb-3">Community</h4>
              <ul className="space-y-2 text-sm text-slate-400">
                <li><a href="https://github.com/Ibrahim77890/CallistoAI" target="_blank" className="hover:text-white transition">GitHub</a></li>
                <li><a href="https://github.com/Ibrahim77890/CallistoAI/issues" target="_blank" className="hover:text-white transition">Issues</a></li>
                <li><a href="https://github.com/Ibrahim77890/CallistoAI/discussions" target="_blank" className="hover:text-white transition">Discussions</a></li>
                <li><a href="#" className="hover:text-white transition">Discord</a></li>
              </ul>
            </div>
          </div>
          <Separator className="bg-slate-800 mb-8" />
          <div className="flex flex-col md:flex-row justify-between items-center text-sm text-slate-400">
            <p>© 2026 CallistoAI. Open source under MIT License.</p>
            <div className="flex gap-6 mt-4 md:mt-0">
              <a href="#" className="hover:text-white transition">Privacy</a>
              <a href="#" className="hover:text-white transition">Terms</a>
              <a href="#" className="hover:text-white transition">Security</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
