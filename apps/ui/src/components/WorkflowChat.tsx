/**
 * Workflow Chat Component
 * Handles agentic workflow conversations
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Send, 
  Loader2, 
  Github, 
  Rocket, 
  AlertTriangle,
  CheckCircle,
  XCircle,
  Sparkles,
  Terminal,
  RefreshCw
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

interface WorkflowStep {
  id: string;
  type: string;
  name: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
  error?: string;
  duration?: number;
}

interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  type?: 'text' | 'workflow' | 'error' | 'warning' | 'success';
  workflow?: {
    id: string;
    pipelineId: string;
    steps: WorkflowStep[];
    status: 'running' | 'completed' | 'failed';
    summary?: string;
    projectInfo?: {
      name: string;
      url: string;
      type: string;
      branch: string;
    };
  };
  warnings?: Array<{
    step: string;
    message: string;
    occurrences: number;
  }>;
}

interface WorkflowChatProps {
  onWorkflowStarted?: (pipelineId: string) => void;
  onWorkflowCompleted?: (result: any) => void;
  projectId?: string;
}

// GitHub URL detection regex
const GITHUB_URL_REGEX = /(?:https?:\/\/)?(?:www\.)?github\.com\/([^\/\s]+)\/([^\/\s]+)(?:\/tree\/([^\/\s]+))?/gi;
const SIMPLE_REPO_REGEX = /([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+)/g;

// Intent detection patterns
const DEPLOY_PATTERNS = [
  /\bdeploy(?:ment|ing)?\b/i,
  /\bdepl(?:oy|poy|py|oyed|oying|oyment)\b/i,
  /deploy\s+(?:the\s+)?(?:project\s+)?(?:from\s+|at\s+|on\s+)?(?:github\s+)?(?:url\s+)?/i,
  /build\s+and\s+deploy/i,
  /clone\s+and\s+deploy/i,
  /run\s+(?:the\s+)?pipeline/i,
  /start\s+(?:the\s+)?workflow/i,
];

const BUILD_PATTERNS = [
  /build\s+(?:the\s+)?(?:project\s+)?/i,
  /\bbuilding\b/i,
  /compile/i,
];

const TEST_PATTERNS = [
  /run\s+tests/i,
  /test\s+(?:the\s+)?(?:project\s+)?/i,
  /\btesting\b/i,
];

export const WorkflowChat = ({ onWorkflowStarted, onWorkflowCompleted, projectId }: WorkflowChatProps) => {
  const { toast } = useToast();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeWorkflow, setActiveWorkflow] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const storageKey = `callisto:workflow-chat:${projectId || 'default-project'}`;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) {
        setMessages([]);
        return;
      }

      const parsed = JSON.parse(raw) as Array<Message & { timestamp: string }>;
      setMessages(
        parsed.map((item) => ({
          ...item,
          timestamp: new Date(item.timestamp),
        }))
      );
    } catch {
      setMessages([]);
    }
  }, [storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify(
          messages.map((item) => ({
            ...item,
            timestamp: item.timestamp instanceof Date ? item.timestamp.toISOString() : item.timestamp,
          }))
        )
      );
    } catch {
    }
  }, [messages, storageKey]);

  const addMessage = useCallback((message: Omit<Message, 'id' | 'timestamp'>) => {
    const newMessage: Message = {
      ...message,
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, newMessage]);
    return newMessage.id;
  }, []);

  const updateMessage = useCallback((id: string, updates: Partial<Message>) => {
    setMessages(prev => prev.map(msg => 
      msg.id === id ? { ...msg, ...updates } : msg
    ));
  }, []);

  const extractGitHubUrl = (text: string): string | null => {
    // Try full URL first
    const urlMatch = text.match(/https?:\/\/github\.com\/[^\s]+/i);
    if (urlMatch) return urlMatch[0].replace(/\.git$/, '');

    // Try owner/repo format
    const simpleMatch = text.match(/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_.-]+)(?!\.\w)/);
    if (simpleMatch) return `https://github.com/${simpleMatch[1]}/${simpleMatch[2]}`;

    return null;
  };

  const extractEnvironment = (text: string): 'development' | 'staging' | 'production' => {
    if (/production|prod/i.test(text)) return 'production';
    if (/staging|stage/i.test(text)) return 'staging';
    return 'development';
  };

  const inferDeployTargetFromDocs = (urls: string[]): 'azure' | 'aws' | 'cloud-run' | 'kubernetes' | undefined => {
    for (const url of urls) {
      const lower = url.toLowerCase();
      if ((lower.includes('learn.microsoft.com') && lower.includes('/azure')) || lower.includes('azure.microsoft.com')) {
        return 'azure';
      }
      if (lower.includes('docs.aws.amazon.com') || lower.includes('aws.amazon.com')) {
        return 'aws';
      }
      if (lower.includes('cloud.google.com') || lower.includes('docs.cloud.google.com')) {
        return 'cloud-run';
      }
      if (lower.includes('kubernetes.io')) {
        return 'kubernetes';
      }
    }

    return undefined;
  };

  const extractDeployTarget = (text: string): 'docker' | 'kubernetes' | 'cloud-run' | 'gke' | 'app-engine' | 'azure' | 'aws' => {
    const explicitTargetMatch = text.match(/\b(?:to|on|into)\s+(azure|aws|gcp|google\s+cloud(?:\s+platform)?|cloud-run|cloud\s*run|gke|app-engine|app\s*engine|kubernetes|k8s|docker)\b/i);
    const explicitTarget = explicitTargetMatch?.[1]?.toLowerCase().replace(/\s+/g, '-');

    if (explicitTarget === 'azure' || explicitTarget === 'aws' || explicitTarget === 'gke' || explicitTarget === 'docker') {
      return explicitTarget;
    }
    if (explicitTarget === 'app-engine' || explicitTarget === 'appengine') return 'app-engine';
    if (explicitTarget === 'kubernetes' || explicitTarget === 'k8s') return 'kubernetes';
    if (explicitTarget === 'gcp' || explicitTarget === 'google-cloud' || explicitTarget === 'google-cloud-platform' || explicitTarget === 'cloud-run' || explicitTarget === 'cloudrun') {
      return 'cloud-run';
    }

    const urls = text.match(/https?:\/\/[^\s)]+/gi) || [];
    const documentationUrls = urls
      .map((url) => url.replace(/[),.;]$/, ''))
      .filter((url) => !/github\.com/i.test(url));
    const docsTarget = inferDeployTargetFromDocs(documentationUrls);
    if (docsTarget) {
      return docsTarget;
    }

    const mentionsAzureOrAws = /\b(azure|aws|amazon\s+web\s+services)\b/i.test(text);
    if (/gke/i.test(text)) return 'gke';
    if (/app\s*-?\s*engine|appengine/i.test(text)) return 'app-engine';
    if (!mentionsAzureOrAws && /cloud\s*-?\s*run|cloudrun|gcp|google\s+cloud|google\s+clod|cloud\s+platform/i.test(text)) {
      return 'cloud-run';
    }
    if (/kubernetes|k8s|kube/i.test(text)) return 'kubernetes';
    if (/\bazure\b/i.test(text)) return 'azure';
    if (/\baws\b/i.test(text)) return 'aws';
    return 'docker';
  };

  const extractDocumentationUrls = (text: string): string[] | undefined => {
    const urls = text.match(/https?:\/\/[^\s)]+/gi) || [];
    const docs = urls
      .map((url) => url.replace(/[),.;]$/, ''))
      .filter((url) => !/github\.com/i.test(url));

    return docs.length ? Array.from(new Set(docs)) : undefined;
  };

  const detectIntent = (text: string): 'deploy' | 'build' | 'test' | 'status' | 'help' | 'unknown' => {
    if (DEPLOY_PATTERNS.some(p => p.test(text))) return 'deploy';
    if (BUILD_PATTERNS.some(p => p.test(text))) return 'build';
    if (TEST_PATTERNS.some(p => p.test(text))) return 'test';
    if (/status|progress|how\s+is/i.test(text)) return 'status';
    if (/help|what\s+can|how\s+do/i.test(text)) return 'help';
    return 'unknown';
  };

  const executeWorkflow = async (
    githubUrl: string,
    environment: string,
    deployTarget: string,
    documentationUrls?: string[]
  ) => {
    let workflowState: NonNullable<Message['workflow']> = {
      id: '',
      pipelineId: '',
      steps: [
        { id: '1', type: 'clone', name: 'Clone Repository', status: 'pending' },
        { id: '2', type: 'analyze', name: 'Analyze Project', status: 'pending' },
        { id: '3', type: 'build', name: 'Build Project', status: 'pending' },
        { id: '4', type: 'test', name: 'Run Tests', status: 'pending' },
        { id: '5', type: 'deploy', name: `Deploy to ${deployTarget}`, status: 'pending' },
      ],
      status: 'running',
      projectInfo: { name: '', url: githubUrl, type: '', branch: 'main' },
    };

    const messageId = addMessage({
      role: 'assistant',
      content: `🚀 Starting deployment workflow for ${githubUrl}...`,
      type: 'workflow',
      workflow: workflowState,
    });

    try {
      // First do preflight check
      const preflightResponse = await axios.post(`${API_BASE_URL}/workflow/preflight`, {
        githubUrl,
        environment,
      }, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token') || ''}`,
        },
      });

      if (preflightResponse.data.warnings?.length > 0) {
        updateMessage(messageId, {
          warnings: preflightResponse.data.warnings,
        });
      }

      const upsertStep = (incomingStep: any, fallbackStatus?: WorkflowStep['status']) => {
        if (!incomingStep?.name) return;

        const normalizedStatus = (fallbackStatus || incomingStep.status || 'running') as WorkflowStep['status'];
        const index = workflowState.steps.findIndex((step) => step.name === incomingStep.name || step.id === incomingStep.id);
        const nextStep: WorkflowStep = {
          id: String(incomingStep.id || crypto.randomUUID()),
          type: String(incomingStep.type || 'workflow'),
          name: String(incomingStep.name),
          status: normalizedStatus,
          error: incomingStep.error,
          duration: incomingStep.duration,
        };

        if (index === -1) {
          workflowState = {
            ...workflowState,
            steps: [...workflowState.steps, nextStep],
          };
        } else {
          const updatedSteps = [...workflowState.steps];
          updatedSteps[index] = {
            ...updatedSteps[index],
            ...nextStep,
          };
          workflowState = {
            ...workflowState,
            steps: updatedSteps,
          };
        }

        updateMessage(messageId, {
          content: `🚀 Running workflow for ${githubUrl}...`,
          workflow: workflowState,
        });
      };

      // Execute workflow with live SSE updates
      const token = localStorage.getItem('token') || '';
      const response = await fetch(`${API_BASE_URL}/workflow/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
        githubUrl,
        environment,
        deployTarget,
        skipTests: false,
          documentationUrls,
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error(`HTTP ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let result: any = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data: ')) continue;

          try {
            const payload = JSON.parse(trimmed.slice(6));

            if (payload.type === 'workflow:started') {
              workflowState = {
                ...workflowState,
                id: String(payload.workflowId || workflowState.id),
                pipelineId: String(payload.pipelineId || workflowState.pipelineId),
              };

              if (payload.workflowId) {
                setActiveWorkflow(String(payload.workflowId));
              }
              if (payload.pipelineId) {
                onWorkflowStarted?.(String(payload.pipelineId));
              }

              updateMessage(messageId, {
                workflow: workflowState,
              });
            }

            if (payload.type === 'step:started') {
              upsertStep(payload.step, 'running');
            }

            if (payload.type === 'step:completed') {
              upsertStep(payload.step, 'completed');
            }

            if (payload.type === 'step:failed') {
              upsertStep({ ...payload.step, error: payload.error || payload.step?.error }, 'failed');
              workflowState = {
                ...workflowState,
                status: 'failed',
              };
            }

            if (payload.type === 'warning' && Array.isArray(payload.warnings)) {
              updateMessage(messageId, {
                warnings: payload.warnings,
              });
            }

            if (payload.type === 'workflow:completed') {
              result = payload.result;
            }
          } catch {
          }
        }
      }

      if (!result) {
        throw new Error('Workflow stream ended before completion payload was received');
      }

      setActiveWorkflow(result.workflowId);
      if (result.pipelineId) {
        onWorkflowStarted?.(result.pipelineId);
      }

      const finalSteps = Array.isArray(result.steps)
        ? result.steps.map((s: any) => ({
            id: String(s.id),
            type: String(s.type),
            name: String(s.name),
            status: s.status as WorkflowStep['status'],
            error: s.error,
            duration: s.duration,
          }))
        : workflowState.steps;

      workflowState = {
        id: String(result.workflowId || workflowState.id),
        pipelineId: String(result.pipelineId || workflowState.pipelineId),
        steps: finalSteps,
        status: result.success ? 'completed' : 'failed',
        summary: result.summary,
        projectInfo: result.projectInfo || workflowState.projectInfo,
      };

      // Update message with final result
      updateMessage(messageId, {
        content: result.success
          ? `✅ Workflow completed successfully!`
          : `❌ Workflow failed: ${result.error || 'Unknown error'}`,
        type: result.success ? 'success' : 'error',
        workflow: workflowState,
      });

      onWorkflowCompleted?.(result);

      if (result.success) {
        toast({
          title: 'Workflow Complete',
          description: `Project ${result.projectInfo?.name} deployed successfully!`,
        });
      } else {
        toast({
          title: 'Workflow Failed',
          description: result.error || 'An error occurred during execution',
          variant: 'destructive',
        });
      }

    } catch (error: any) {
      updateMessage(messageId, {
        content: `❌ Failed to execute workflow: ${error?.response?.data?.error || error.message}`,
        type: 'error',
      });

      toast({
        title: 'Workflow Error',
        description: error?.response?.data?.error || error.message,
        variant: 'destructive',
      });
    }
  };

  const handleSend = async () => {
    if (!inputValue.trim() || isProcessing) return;

    const userMessage = inputValue.trim();
    setInputValue('');
    setIsProcessing(true);

    // Add user message
    addMessage({
      role: 'user',
      content: userMessage,
      type: 'text',
    });

    try {
      const intent = detectIntent(userMessage);
      const githubUrl = extractGitHubUrl(userMessage);

      switch (intent) {
        case 'deploy':
          if (!githubUrl) {
            addMessage({
              role: 'assistant',
              content: `🤔 I need a GitHub URL to deploy. Please provide one like:\n\n\`Deploy https://github.com/owner/repo\`\n\nor\n\n\`Deploy owner/repo to kubernetes\``,
              type: 'text',
            });
          } else {
            const environment = extractEnvironment(userMessage);
            const deployTarget = extractDeployTarget(userMessage);
            const documentationUrls = extractDocumentationUrls(userMessage);
            await executeWorkflow(githubUrl, environment, deployTarget, documentationUrls);
          }
          break;

        case 'build':
          if (!githubUrl) {
            addMessage({
              role: 'assistant',
              content: `🔨 I need a GitHub URL to build. Please provide one like:\n\n\`Build https://github.com/owner/repo\``,
              type: 'text',
            });
          } else {
            // Execute build-only workflow
            addMessage({
              role: 'assistant',
              content: `🔨 Starting build for ${githubUrl}...`,
              type: 'text',
            });
            // TODO: Implement build-only workflow
          }
          break;

        case 'test':
          addMessage({
            role: 'assistant',
            content: `🧪 To run tests, I need a GitHub URL. Please provide one like:\n\n\`Test https://github.com/owner/repo\``,
            type: 'text',
          });
          break;

        case 'status':
          if (activeWorkflow) {
            addMessage({
              role: 'assistant',
              content: `📊 Checking workflow status...`,
              type: 'text',
            });
            // TODO: Fetch and display status
          } else {
            addMessage({
              role: 'assistant',
              content: `📊 No active workflow. Start one by saying:\n\n\`Deploy https://github.com/owner/repo\``,
              type: 'text',
            });
          }
          break;

        case 'help':
          addMessage({
            role: 'assistant',
            content: `🤖 **CallistoAI Workflow Assistant**

I can help you build, test, and deploy projects from GitHub. Here's what I can do:

**Deploy a project:**
\`Deploy https://github.com/owner/repo to kubernetes\`
\`Deploy owner/repo to docker for production\`

**Build a project:**
\`Build https://github.com/owner/repo\`

**Run tests:**
\`Test https://github.com/owner/repo\`

**Check status:**
\`What's the status of my workflow?\`

I'll clone the repository, analyze it, build it, run tests, and deploy it - all while showing you live progress!`,
            type: 'text',
          });
          break;

        default:
          // Try to be helpful with unknown intent
          if (githubUrl) {
            addMessage({
              role: 'assistant',
              content: `🤔 I found a GitHub URL in your message. Would you like me to:\n\n1. **Deploy it**: \`Deploy ${githubUrl}\`\n2. **Build it**: \`Build ${githubUrl}\`\n3. **Test it**: \`Test ${githubUrl}\``,
              type: 'text',
            });
          } else {
            addMessage({
              role: 'assistant',
              content: `🤔 I'm not sure what you'd like me to do. Try:\n\n\`Deploy https://github.com/owner/repo\`\n\nor type \`help\` to see what I can do!`,
              type: 'text',
            });
          }
      }

    } catch (error: any) {
      addMessage({
        role: 'assistant',
        content: `❌ An error occurred: ${error.message}`,
        type: 'error',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const renderWorkflowSteps = (steps: WorkflowStep[]) => (
    <div className="space-y-2 mt-3">
      {steps.map((step, idx) => (
        <motion.div
          key={step.id}
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: idx * 0.1 }}
          className={`flex items-center gap-3 p-2 rounded-lg ${
            step.status === 'completed' ? 'bg-green-500/10' :
            step.status === 'failed' ? 'bg-red-500/10' :
            step.status === 'running' ? 'bg-blue-500/10' :
            'bg-muted/50'
          }`}
        >
          <motion.div
            animate={step.status === 'running' ? {
              scale: [1, 1.2, 1],
            } : {}}
            transition={{ duration: 1, repeat: Infinity }}
          >
            {step.status === 'completed' ? (
              <CheckCircle className="h-4 w-4 text-green-500" />
            ) : step.status === 'failed' ? (
              <XCircle className="h-4 w-4 text-red-500" />
            ) : step.status === 'running' ? (
              <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />
            ) : (
              <div className="h-4 w-4 rounded-full border-2 border-muted-foreground/30" />
            )}
          </motion.div>
          <div className="flex-1">
            <span className="text-sm">{step.name}</span>
            {step.error && (
              <p className="text-xs text-red-500 mt-0.5">{step.error}</p>
            )}
          </div>
          {step.duration && (
            <span className="text-xs text-muted-foreground">
              {(step.duration / 1000).toFixed(1)}s
            </span>
          )}
        </motion.div>
      ))}
    </div>
  );

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-4">
          <AnimatePresence mode="popLayout">
            {messages.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center py-12"
              >
                <motion.div
                  animate={{ 
                    scale: [1, 1.05, 1],
                    rotate: [0, 5, -5, 0],
                  }}
                  transition={{ duration: 3, repeat: Infinity }}
                  className="inline-flex p-4 rounded-full bg-primary/10 mb-4"
                >
                  <Sparkles className="h-8 w-8 text-primary" />
                </motion.div>
                <h3 className="text-lg font-semibold mb-2">
                  CallistoAI Workflow Assistant
                </h3>
                <p className="text-muted-foreground text-sm max-w-md mx-auto">
                  Deploy projects from GitHub with a simple command. Try:
                </p>
                <div className="mt-4 space-y-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setInputValue('Deploy https://github.com/facebook/react')}
                    className="text-xs"
                  >
                    <Github className="h-3 w-3 mr-2" />
                    Deploy facebook/react
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setInputValue('help')}
                    className="text-xs ml-2"
                  >
                    Show help
                  </Button>
                </div>
              </motion.div>
            ) : (
              messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <Card className={`max-w-[85%] ${
                    msg.role === 'user' 
                      ? 'bg-primary text-primary-foreground' 
                      : msg.type === 'error'
                      ? 'bg-red-500/10 border-red-500/30'
                      : msg.type === 'success'
                      ? 'bg-green-500/10 border-green-500/30'
                      : msg.type === 'warning'
                      ? 'bg-yellow-500/10 border-yellow-500/30'
                      : ''
                  }`}>
                    <CardContent className="p-3">
                      {/* Warnings */}
                      {msg.warnings && msg.warnings.length > 0 && (
                        <div className="mb-3 p-2 rounded bg-yellow-500/10 border border-yellow-500/30">
                          <div className="flex items-center gap-2 mb-1">
                            <AlertTriangle className="h-4 w-4 text-yellow-500" />
                            <span className="text-xs font-medium text-yellow-600">
                              Potential Issues Detected
                            </span>
                          </div>
                          {msg.warnings.map((w, i) => (
                            <p key={i} className="text-xs text-muted-foreground">
                              • {w.step}: {w.message}
                            </p>
                          ))}
                        </div>
                      )}

                      {/* Content */}
                      <div className="prose prose-sm max-w-none dark:prose-invert">
                        <p className="whitespace-pre-wrap text-sm">{msg.content}</p>
                      </div>

                      {/* Workflow steps */}
                      {msg.workflow?.steps && renderWorkflowSteps(msg.workflow.steps)}

                      {/* Project info */}
                      {msg.workflow?.projectInfo && msg.workflow.projectInfo.name && (
                        <div className="mt-3 pt-3 border-t border-border/50">
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Github className="h-3 w-3" />
                            <span>{msg.workflow.projectInfo.name}</span>
                            <Badge variant="outline" className="text-xs">
                              {msg.workflow.projectInfo.type}
                            </Badge>
                            <Badge variant="outline" className="text-xs">
                              {msg.workflow.projectInfo.branch}
                            </Badge>
                          </div>
                        </div>
                      )}

                      {/* Timestamp */}
                      <p className={`text-xs mt-2 ${
                        msg.role === 'user' ? 'text-primary-foreground/70' : 'text-muted-foreground'
                      }`}>
                        {msg.timestamp.toLocaleTimeString()}
                      </p>
                    </CardContent>
                  </Card>
                </motion.div>
              ))
            )}
          </AnimatePresence>
          <div ref={scrollRef} />
        </div>
      </ScrollArea>

      {/* Input */}
      <div className="p-4 border-t">
        <div className="flex gap-2">
          <textarea
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Deploy https://github.com/owner/repo to kubernetes..."
            className="flex-1 min-h-[60px] p-3 rounded-lg border bg-background resize-none focus:outline-none focus:ring-2 focus:ring-primary/50"
            disabled={isProcessing}
          />
          <div className="flex flex-col gap-2">
            <Button
              onClick={handleSend}
              disabled={isProcessing || !inputValue.trim()}
              className="h-full"
            >
              {isProcessing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <Badge
            variant="outline"
            className="cursor-pointer hover:bg-primary/10"
            onClick={() => setInputValue('Deploy https://github.com/')}
          >
            <Rocket className="h-3 w-3 mr-1" />
            Deploy
          </Badge>
          <Badge
            variant="outline"
            className="cursor-pointer hover:bg-primary/10"
            onClick={() => setInputValue('help')}
          >
            Help
          </Badge>
        </div>
      </div>
    </div>
  );
};

export default WorkflowChat;
