/**
 * Integrations Page Demo
 * Showcases cloud provider integration with documentation crawling and IaC generation
 */

import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';
import {
  Cloud,
  FileText,
  Code,
  CheckCircle,
  Loader2,
  Globe,
  FileCode,
  Download,
  Copy,
  Sparkles
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Progress } from '../ui/progress';

interface ProcessStep {
  id: string;
  name: string;
  icon: React.ElementType;
  status: 'pending' | 'active' | 'completed';
  logs: string[];
}

interface Template {
  name: string;
  type: 'terraform' | 'pulumi' | 'cloudformation';
  icon: string;
  lines: number;
}

const steps: Omit<ProcessStep, 'status' | 'logs'>[] = [
  { id: 'crawl', name: 'Documentation Crawl', icon: Globe },
  { id: 'extract', name: 'CLI Extraction', icon: FileText },
  { id: 'generate', name: 'Template Generation', icon: Code },
  { id: 'validate', name: 'Validation', icon: CheckCircle }
];

const stepLogs = [
  [
    'Fetching: https://cloud.google.com/kubernetes-engine/docs/quickstart',
    'Crawling 15 pages with Tavily API...',
    'Extracted 127 CLI commands',
    'Identified service: Google Kubernetes Engine',
  ],
  [
    'Parsing gcloud commands...',
    'Analyzing command structure and parameters',
    'Building command graph with 45 nodes',
    'Mapped 12 resource types',
  ],
  [
    'Converting to Terraform HCL syntax...',
    'Creating resource blocks: google_container_cluster',
    'Generating variables and outputs',
    'Creating Pulumi TypeScript alternative...',
    'Generating CloudFormation YAML template',
  ],
  [
    'Validating Terraform syntax ✓',
    'Validating Pulumi syntax ✓',
    'Validating CloudFormation syntax ✓',
    'Storing in Neo4j knowledge graph...',
    'Integration created successfully!',
  ]
];

const generatedTemplates: Template[] = [
  { name: 'gke-cluster.tf', type: 'terraform', icon: '🔷', lines: 127 },
  { name: 'gke-cluster.ts', type: 'pulumi', icon: '⚡', lines: 98 },
  { name: 'gke-cluster.yml', type: 'cloudformation', icon: '☁️', lines: 156 }
];

export default function IntegrationsPageDemo() {
  const [processSteps, setProcessSteps] = useState<ProcessStep[]>(
    steps.map(s => ({ ...s, status: 'pending', logs: [] }))
  );
  const [currentStepIndex, setCurrentStepIndex] = useState(-1);
  const [currentLogIndex, setCurrentLogIndex] = useState(0);
  const [isStarted, setIsStarted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [showTemplates, setShowTemplates] = useState(false);

  useEffect(() => {
    if (!isStarted) {
      const timer = setTimeout(() => setIsStarted(true), 500);
      return () => clearTimeout(timer);
    }

    if (currentStepIndex === -1) {
      setCurrentStepIndex(0);
      setProcessSteps(prev => prev.map((s, i) => 
        i === 0 ? { ...s, status: 'active' } : s
      ));
      return;
    }

    const currentStep = processSteps[currentStepIndex];
    const currentStepLogs = stepLogs[currentStepIndex];

    if (currentLogIndex < currentStepLogs.length) {
      const timer = setTimeout(() => {
        setProcessSteps(prev => prev.map((s, i) => 
          i === currentStepIndex 
            ? { ...s, logs: [...s.logs, currentStepLogs[currentLogIndex]] }
            : s
        ));
        setCurrentLogIndex(prev => prev + 1);
        
        // Calculate total progress
        const totalLogs = stepLogs.reduce((sum, logs) => sum + logs.length, 0);
        const completedLogs = stepLogs.slice(0, currentStepIndex).reduce((sum, logs) => sum + logs.length, 0) + currentLogIndex + 1;
        setProgress((completedLogs / totalLogs) * 100);

        // Show templates when generation step starts
        if (currentStepIndex === 2 && currentLogIndex === 2) {
          setShowTemplates(true);
          // Animate templates appearing
          generatedTemplates.forEach((template, idx) => {
            setTimeout(() => {
              setTemplates(prev => [...prev, template]);
            }, idx * 400);
          });
        }
      }, 700);
      return () => clearTimeout(timer);
    }

    // Move to next step
    if (currentStepIndex < processSteps.length - 1) {
      const timer = setTimeout(() => {
        setProcessSteps(prev => prev.map((s, i) => {
          if (i === currentStepIndex) return { ...s, status: 'completed' };
          if (i === currentStepIndex + 1) return { ...s, status: 'active' };
          return s;
        }));
        setCurrentStepIndex(prev => prev + 1);
        setCurrentLogIndex(0);
      }, 800);
      return () => clearTimeout(timer);
    }

    // All steps completed
    if (currentStepIndex === processSteps.length - 1 && currentStep.status === 'active') {
      const timer = setTimeout(() => {
        setProcessSteps(prev => prev.map((s, i) =>
          i === currentStepIndex ? { ...s, status: 'completed' } : s
        ));
        setProgress(100);

        // Reset after 3 seconds
        setTimeout(() => {
          setProcessSteps(steps.map(s => ({ ...s, status: 'pending', logs: [] })));
          setCurrentStepIndex(-1);
          setCurrentLogIndex(0);
          setIsStarted(false);
          setProgress(0);
          setTemplates([]);
          setShowTemplates(false);
        }, 3000);
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [isStarted, currentStepIndex, currentLogIndex, processSteps]);

  const getStatusIcon = (status: ProcessStep['status']) => {
    switch (status) {
      case 'completed': return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'active': return <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />;
      default: return <div className="h-5 w-5 rounded-full border-2 border-slate-600" />;
    }
  };

  return (
    <div className="w-full h-full bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 rounded-lg p-6">
      <div className="h-full flex flex-col">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-2xl font-bold text-white mb-1 flex items-center gap-2">
                <Sparkles className="h-6 w-6 text-cyan-400" />
                Cloud Integration Setup
              </h2>
              <p className="text-slate-400 text-sm">AI-powered documentation crawling & IaC generation</p>
            </div>
            <Badge variant={progress === 100 ? "default" : 'secondary'} className="text-sm px-4 py-2">
              <Cloud className="h-4 w-4 mr-2" />
              {progress === 100 ? 'Completed' : 'Processing'}
            </Badge>
          </div>

          {/* Provider Info */}
          <Card className="bg-slate-900/50 border-slate-800">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-blue-500/20 flex items-center justify-center">
                    <Cloud className="h-6 w-6 text-blue-400" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">Google Cloud Platform</p>
                    <p className="text-xs text-slate-400">Kubernetes Engine - GKE</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500 mb-1">Progress</p>
                  <p className="text-sm font-medium text-white">{Math.round(progress)}%</p>
                </div>
              </div>
              <Progress value={progress} className="mt-3 h-2" />
            </CardContent>
          </Card>
        </div>

        {/* Process Steps and Output */}
        <div className="flex-1 grid grid-cols-2 gap-4 overflow-hidden">
          {/* Left: Process Steps */}
          <div className="space-y-3 overflow-y-auto pr-2">
            {processSteps.map((step, idx) => {
              const StepIcon = step.icon;
              return (
                <motion.div
                  key={step.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.5, delay: idx * 0.1 }}
                >
                  <Card className={`
                    border-2 transition-all
                    ${step.status === 'completed' ? 'border-green-500/50 bg-green-500/10' :
                      step.status === 'active' ? 'border-blue-500/50 bg-blue-500/10' :
                      'border-slate-700 bg-slate-800/50'}
                  `}>
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <StepIcon className="h-5 w-5 text-slate-300" />
                          <CardTitle className="text-base">{step.name}</CardTitle>
                        </div>
                        {getStatusIcon(step.status)}
                      </div>
                    </CardHeader>
                    <CardContent className="pb-3">
                      <div className="space-y-1">
                        <AnimatePresence>
                          {step.logs.map((log, logIdx) => (
                            <motion.div
                              key={`${step.id}-${logIdx}`}
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ duration: 0.3 }}
                              className="text-xs font-mono text-slate-400 flex items-start gap-2"
                            >
                              <span className="text-slate-600 flex-shrink-0">›</span>
                              <span className="flex-1">{log}</span>
                            </motion.div>
                          ))}
                        </AnimatePresence>
                        {step.status === 'active' && step.logs.length === 0 && (
                          <div className="text-xs text-slate-500 italic">Initializing...</div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>

          {/* Right: Generated Templates */}
          <div>
            <Card className="h-full bg-slate-900/50 border-slate-800">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <FileCode className="h-5 w-5 text-purple-400" />
                  Generated IaC Templates
                </CardTitle>
              </CardHeader>
              <CardContent>
                {showTemplates ? (
                  <div className="space-y-3">
                    <AnimatePresence>
                      {templates.map((template, idx) => (
                        <motion.div
                          key={template.name}
                          initial={{ opacity: 0, scale: 0.9, y: 20 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          transition={{ duration: 0.3 }}
                        >
                          <Card className="bg-slate-800/50 border-slate-700 hover:border-purple-500/50 transition-all">
                            <CardContent className="p-4">
                              <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2">
                                  <span className="text-2xl">{template.icon}</span>
                                  <div>
                                    <p className="text-sm font-semibold text-white">{template.name}</p>
                                    <p className="text-xs text-slate-500 capitalize">{template.type}</p>
                                  </div>
                                </div>
                                <Badge variant="outline" className="text-xs">
                                  {template.lines} lines
                                </Badge>
                              </div>
                              <div className="flex gap-2">
                                <Button size="sm" variant="outline" className="flex-1 text-xs">
                                  <Copy className="h-3 w-3 mr-1" />
                                  Copy
                                </Button>
                                <Button size="sm" variant="outline" className="flex-1 text-xs">
                                  <Download className="h-3 w-3 mr-1" />
                                  Download
                                </Button>
                              </div>
                            </CardContent>
                          </Card>
                        </motion.div>
                      ))}
                    </AnimatePresence>

                    {progress === 100 && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.5 }}
                      >
                        <Card className="bg-gradient-to-r from-green-500/20 to-blue-500/20 border-green-500/50">
                          <CardContent className="p-3">
                            <div className="flex items-center gap-2">
                              <CheckCircle className="h-5 w-5 text-green-400" />
                              <div>
                                <p className="text-sm font-semibold text-white">Integration Ready!</p>
                                <p className="text-xs text-slate-400">3 templates generated successfully</p>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    )}
                  </div>
                ) : (
                  <div className="h-full flex items-center justify-center">
                    <div className="text-center text-slate-500">
                      <FileCode className="h-12 w-12 mx-auto mb-3 opacity-30" />
                      <p className="text-sm">Templates will appear here...</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
