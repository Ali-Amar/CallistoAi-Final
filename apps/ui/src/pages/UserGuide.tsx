import { motion } from "framer-motion";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  BookOpen, 
  MessageSquare, 
  Zap, 
  Shield, 
  GitBranch, 
  Activity,
  RefreshCw,
  Database,
  Terminal,
  Sparkles,
  CheckCircle2,
  ArrowRight
} from "lucide-react";

const features = [
  {
    icon: MessageSquare,
    title: "Conversational Deployment",
    description: "Deploy services using natural language commands",
    example: "Deploy auth-service to production",
    color: "text-primary",
    bgColor: "bg-primary/10",
  },
  {
    icon: GitBranch,
    title: "Dependency Management",
    description: "Automatic dependency resolution using Neo4j graph database",
    example: "Show dependencies for payment-api",
    color: "text-accent",
    bgColor: "bg-accent/10",
  },
  {
    icon: RefreshCw,
    title: "Self-Healing Pipelines",
    description: "AI automatically detects and fixes deployment failures",
    example: "Rollback on health check failure",
    color: "text-warning",
    bgColor: "bg-warning/10",
  },
  {
    icon: Database,
    title: "Intelligent Caching",
    description: "Redis-powered artifact caching reduces build time by 40%",
    example: "Reuse cached Docker layers",
    color: "text-success",
    bgColor: "bg-success/10",
  },
];

const quickStart = [
  {
    step: 1,
    title: "Connect Your Repository",
    description: "Link your GitHub, GitLab, or Bitbucket repository",
    icon: GitBranch,
  },
  {
    step: 2,
    title: "Chat with Callisto AI",
    description: "Use natural language to describe what you want to deploy",
    icon: MessageSquare,
  },
  {
    step: 3,
    title: "Monitor Deployment",
    description: "Watch real-time progress and get instant notifications",
    icon: Activity,
  },
  {
    step: 4,
    title: "Review & Optimize",
    description: "Check audit logs and optimize based on AI recommendations",
    icon: Sparkles,
  },
];

const commands = [
  { command: "Deploy [service] to [environment]", description: "Deploy a specific service" },
  { command: "Rollback [service] to previous version", description: "Revert to last stable deployment" },
  { command: "Show deployment status", description: "Get current pipeline status" },
  { command: "What services depend on [service]?", description: "Query dependency graph" },
  { command: "Run tests for [service]", description: "Execute test suite" },
  { command: "Show cache statistics", description: "View cache performance metrics" },
];

export default function UserGuide() {
  return (
    <div className="min-h-screen bg-gradient-dark-bg">
      <div className="p-6 space-y-8 max-w-7xl mx-auto">
        {/* Hero Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center space-y-4 py-12"
        >
          <motion.div
            className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-primary shadow-glow mb-4"
            animate={{ rotate: [0, 5, -5, 0] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          >
            <BookOpen className="w-10 h-10 text-white" />
          </motion.div>
          <h1 className="text-5xl font-bold bg-gradient-primary bg-clip-text text-transparent">
            User Guide
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Master Callisto AI's conversational CI/CD automation in minutes
          </p>
        </motion.div>

        {/* Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {features.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 * index }}
            >
              <Card className="h-full hover:shadow-colored transition-all duration-300 border-2 hover:border-primary/30">
                <CardHeader>
                  <div className="flex items-center gap-4">
                    <motion.div
                      className={`w-12 h-12 rounded-xl ${feature.bgColor} flex items-center justify-center`}
                      whileHover={{ scale: 1.1, rotate: 5 }}
                      transition={{ type: "spring", stiffness: 400 }}
                    >
                      <feature.icon className={`w-6 h-6 ${feature.color}`} />
                    </motion.div>
                    <div>
                      <CardTitle className="text-xl">{feature.title}</CardTitle>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-muted-foreground">{feature.description}</p>
                  <div className="bg-muted/50 rounded-lg p-3 border-l-4 border-primary">
                    <p className="text-sm font-mono text-foreground">
                      <Terminal className="w-4 h-4 inline mr-2 text-primary" />
                      {feature.example}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Quick Start Guide */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.4 }}
        >
          <Card className="shadow-glow border-primary/20">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-gradient-success flex items-center justify-center">
                  <Zap className="w-5 h-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-2xl">Quick Start Guide</CardTitle>
                  <CardDescription>Get up and running in 4 easy steps</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {quickStart.map((item, index) => (
                  <motion.div
                    key={item.step}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.3, delay: 0.5 + index * 0.1 }}
                    className="relative"
                  >
                    <div className="text-center space-y-3">
                      <motion.div
                        className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gradient-primary text-white shadow-lg"
                        whileHover={{ scale: 1.1 }}
                        transition={{ type: "spring", stiffness: 400 }}
                      >
                        <item.icon className="w-8 h-8" />
                      </motion.div>
                      <Badge className="bg-primary/10 text-primary border-primary/20">
                        Step {item.step}
                      </Badge>
                      <h3 className="font-semibold text-lg">{item.title}</h3>
                      <p className="text-sm text-muted-foreground">{item.description}</p>
                    </div>
                    {index < quickStart.length - 1 && (
                      <motion.div
                        className="hidden lg:block absolute top-8 -right-12 text-primary"
                        animate={{ x: [0, 5, 0] }}
                        transition={{ duration: 2, repeat: Infinity }}
                      >
                        <ArrowRight className="w-8 h-8" />
                      </motion.div>
                    )}
                  </motion.div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Common Commands */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.6 }}
        >
          <Card className="shadow-colored border-accent/20">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-gradient-accent flex items-center justify-center">
                  <Terminal className="w-5 h-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-2xl">Common Commands</CardTitle>
                  <CardDescription>Frequently used natural language commands</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {commands.map((item, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: 0.7 + index * 0.05 }}
                    whileHover={{ scale: 1.02 }}
                    className="p-4 rounded-lg bg-gradient-to-r from-primary/5 to-accent/5 border border-primary/20 hover:border-primary/40 transition-all"
                  >
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-success mt-1 flex-shrink-0" />
                      <div className="space-y-1">
                        <code className="text-sm font-semibold text-primary">
                          {item.command}
                        </code>
                        <p className="text-sm text-muted-foreground">{item.description}</p>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Best Practices */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.8 }}
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          <Card className="border-success/20 hover:shadow-lg transition-shadow">
            <CardHeader>
              <Shield className="w-8 h-8 text-success mb-2" />
              <CardTitle>Security Best Practices</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>• Use role-based access control</p>
              <p>• Enable audit logging for compliance</p>
              <p>• Review AI decisions regularly</p>
              <p>• Rotate deployment credentials</p>
            </CardContent>
          </Card>

          <Card className="border-warning/20 hover:shadow-lg transition-shadow">
            <CardHeader>
              <Zap className="w-8 h-8 text-warning mb-2" />
              <CardTitle>Performance Tips</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>• Leverage intelligent caching</p>
              <p>• Use incremental deployments</p>
              <p>• Monitor cache hit rates</p>
              <p>• Optimize dependency graphs</p>
            </CardContent>
          </Card>

          <Card className="border-primary/20 hover:shadow-lg transition-shadow">
            <CardHeader>
              <Activity className="w-8 h-8 text-primary mb-2" />
              <CardTitle>Monitoring Tips</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>• Set up deployment notifications</p>
              <p>• Review failure patterns</p>
              <p>• Track deployment velocity</p>
              <p>• Use real-time dashboards</p>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
