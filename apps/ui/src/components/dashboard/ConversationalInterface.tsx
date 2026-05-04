import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquare, Send, Sparkles, Loader2, StopCircle, Wrench, XCircle, Gem, ChevronLeft, ChevronRight, Github, Cloud, Settings, Zap, Database, Box, Network, Cpu } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Badge } from '../ui/badge';
import { ScrollArea } from '../ui/scroll-area';
import { ChatMessage, type ChatMessageData } from '../ChatMessage';
import { InlineAgentProgress } from '../InlineAgentProgress';
import { ProjectSelector } from '../ProjectSelector';
import { useTriggerBuild } from '../../hooks/use-builds';
import { useToast } from '../../hooks/use-toast';
import { useProjectLock, useLockProject } from '../../hooks/use-chat-history';
import type { BuildRequest } from '../../types/api';
import axios from 'axios';

interface SimplifiedMessage {
  role: string;
  content: string;
  timestamp?: Date;
}

interface ConversationalInterfaceProps {
  onBuildTriggered?: (taskId: string) => void;
  onMessagesUpdate?: (messages: SimplifiedMessage[]) => void;
  projectId?: string;
  sessionId?: string;
  onSessionCreated?: (sessionId: string) => void;
  onPipelineStarted?: (pipelineId: string) => void;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';
const DEFAULT_GCP_DOCS_URL = 'https://docs.cloud.google.com/docs';
const DEPLOY_INTENT_REGEX = /\b(deploy(?:ment|ing)?|depl(?:oy|poy|py|oyed|oying|oyment)|depoy|release|ship|rollout|launch|publish|go\s+live)\b/i;
const PIPELINE_INTENT_REGEX = /\b(start|run|execute)\s+(?:the\s+)?(?:pipeline|workflow)\b/i;

type DeploymentEnvironment = 'development' | 'staging' | 'production';
type ProvisioningFormat = 'terraform' | 'pulumi' | 'cloudformation' | 'bicep' | 'yaml';

interface DeployIntent {
  githubUrl: string;
  branch?: string;
  deployTarget: string;
  environment: DeploymentEnvironment;
  namespace?: string;
  replicaCount?: number;
  integrationIds?: string[];
  documentationUrls?: string[];
  cloudProjectId?: string;
  cloudRegion?: string;
  credentialSecretNames?: string[];
  provisioningFormat?: ProvisioningFormat;
  customDomain?: string;
  gcpAuthConfirmed?: boolean;
}

interface PendingDeployContext {
  intent: DeployIntent;
  missing: string[];
  createdAt: number;
}

interface LiveAgentState {
  name: string;
  phase: 'running' | 'idle';
  source: 'workflow' | 'chat';
  stepName?: string;
}

interface LastProjectContext {
  projectId?: string;
  githubUrl: string;
  branch?: string;
  deployTarget?: string;
  environment?: DeploymentEnvironment;
  projectName?: string;
  architecture?: string;
  summary?: string;
  updatedAt: number;
}

interface PipelineContextHistoryEntry {
  id: number;
  eventType: string;
  stepName?: string;
  stepAgent?: string;
  stepStatus?: string;
  createdAt: string;
}

interface PipelineContextSnapshot {
  sessionId: string;
  projectId: string;
  pipelineId?: string;
  currentStep?: string;
  currentAgent?: string;
  pipelineStatus: string;
  updatedAt: string;
}

interface AgentActivityItem {
  name: string;
  status: 'idle' | 'running' | 'completed' | 'failed';
  stepName?: string;
  updatedAt?: string;
}

const AGENT_RAIL_ORDER = [
  'Intake Agent',
  'Repository Agent',
  'Architecture Agent',
  'Build Agent',
  'Test Agent',
  'Deployment Agent',
  'Workflow Orchestrator',
  'Conversation Agent',
];

export const ConversationalInterface = ({ onBuildTriggered, onMessagesUpdate, projectId, sessionId: initialSessionId, onSessionCreated, onPipelineStarted }: ConversationalInterfaceProps) => {
  const [messages, setMessages] = useState<ChatMessageData[]>([]);
  const [userName, setUserName] = useState('User');
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(initialSessionId || null);
  const [pendingDeploy, setPendingDeploy] = useState<PendingDeployContext | null>(null);
  const [liveAgent, setLiveAgent] = useState<LiveAgentState | null>(null);
  const [lastProjectContext, setLastProjectContext] = useState<LastProjectContext | null>(null);
  const [pipelineContext, setPipelineContext] = useState<PipelineContextSnapshot | null>(null);
  const [agentActivity, setAgentActivity] = useState<AgentActivityItem[]>([]);
  const [projectBootstrapInProgress, setProjectBootstrapInProgress] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const sendInProgressRef = useRef(false);
  const lastSentRef = useRef<{ content: string; at: number } | null>(null);
  const hasHydratedRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { mutate: triggerBuild, isPending: isBuildPending } = useTriggerBuild();
  const { toast } = useToast();
  const { mutate: lockProject } = useLockProject();
  const { data: projectLock } = useProjectLock(activeSessionId || undefined);

  const lockProjectForSession = useCallback((sessionId: string, projectId: string): Promise<void> => {
    return new Promise((resolve, reject) => {
      lockProject(
        { sessionId, projectId },
        {
          onSuccess: () => resolve(),
          onError: (error) => reject(error),
        }
      );
    });
  }, [lockProject]);

  const isGcpLikeTarget = useCallback((target: string) => {
    const normalized = target.trim().toLowerCase();
    return ['gcp', 'cloud-run', 'cloudrun', 'gke', 'app-engine', 'appengine'].includes(normalized);
  }, []);

  const isCloudProviderTarget = useCallback((target: string) => {
    const normalized = target.trim().toLowerCase();
    return isGcpLikeTarget(normalized) || normalized === 'azure' || normalized === 'aws';
  }, [isGcpLikeTarget]);

  const normalizeDeployTarget = useCallback((target: string): string => {
    const normalized = target.trim().toLowerCase();
    if (normalized === 'gcp') return 'cloud-run';
    if (normalized === 'google-cloud') return 'cloud-run';
    if (normalized === 'google-cloud-platform') return 'cloud-run';
    if (normalized === 'cloudrun') return 'cloud-run';
    if (normalized === 'appengine') return 'app-engine';
    if (normalized === 'k8s') return 'kubernetes';
    return normalized;
  }, []);

  const inferDeployTargetFromDocs = useCallback((urls: string[]): string | undefined => {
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
  }, []);

  const chatStorageKey = useCallback(() => `callisto:chat:${projectId || 'default-project'}`, [projectId]);
  const pendingDeployStorageKey = useCallback(() => `callisto:pending-deploy:${projectId || 'default-project'}`, [projectId]);
  const sessionStorageKey = useCallback(() => `callisto:session:${projectId || 'default-project'}`, [projectId]);
  const projectContextStorageKey = useCallback(() => `callisto:last-project-context:${projectId || 'default-project'}`, [projectId]);

  const getLocalSecretNames = useCallback((): string[] => {
    try {
      const raw = localStorage.getItem('callistoSecrets');
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      return Object.keys(parsed || {}).filter((name) => Boolean(name));
    } catch {
      return [];
    }
  }, []);

  const ensureSession = useCallback(async (): Promise<string | null> => {
    if (activeSessionId) return activeSessionId;
    if (!projectId) return null;
    try {
      const token = localStorage.getItem('token') || '';
      const response = await axios.post(`${API_BASE_URL}/chat/sessions`, {
        projectId,
        projectName: projectId,
      }, { headers: { Authorization: `Bearer ${token}` } });
      const sid = response.data.sessionId;
      setActiveSessionId(sid);
      try {
        localStorage.setItem(sessionStorageKey(), sid);
      } catch {
      }
      onSessionCreated?.(sid);
      return sid;
    } catch {
      return null;
    }
  }, [activeSessionId, projectId, onSessionCreated, sessionStorageKey]);

  const appendMessageToSession = useCallback(async (
    sessionId: string,
    role: 'user' | 'assistant' | 'system',
    content: string,
    metadata?: ChatMessageData['metadata']
  ): Promise<void> => {
    try {
      const token = localStorage.getItem('token') || '';
      await axios.post(
        `${API_BASE_URL}/chat/sessions/${sessionId}/messages`,
        { role, content, metadata },
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } catch {
      // Keep UX responsive even if persistence fails.
    }
  }, []);

  const upsertAgentActivity = useCallback((
    agentName: string,
    status: AgentActivityItem['status'],
    stepName?: string,
    updatedAt?: string
  ) => {
    setAgentActivity((previous) => {
      const now = updatedAt || new Date().toISOString();
      const knownAgents = new Set([...AGENT_RAIL_ORDER, ...previous.map((item) => item.name), agentName]);
      const byName = new Map<string, AgentActivityItem>();

      knownAgents.forEach((name) => {
        const existing = previous.find((item) => item.name === name);
        byName.set(name, existing || { name, status: 'idle' });
      });

      const nextStatus = status === 'idle' ? (byName.get(agentName)?.status === 'running' ? 'completed' : 'idle') : status;
      byName.set(agentName, {
        ...(byName.get(agentName) || { name: agentName, status: 'idle' as const }),
        status: nextStatus,
        stepName: stepName || byName.get(agentName)?.stepName,
        updatedAt: now,
      });

      return Array.from(byName.values()).sort((a, b) => {
        const ai = AGENT_RAIL_ORDER.indexOf(a.name);
        const bi = AGENT_RAIL_ORDER.indexOf(b.name);
        const aw = ai === -1 ? 100 : ai;
        const bw = bi === -1 ? 100 : bi;
        return aw - bw;
      });
    });
  }, []);

  const setLiveAgentState = useCallback((next: LiveAgentState | null) => {
    setLiveAgent(next);
    if (!next) {
      return;
    }

    const status: AgentActivityItem['status'] = next.phase === 'running' ? 'running' : 'completed';
    upsertAgentActivity(next.name, status, next.stepName);
  }, [upsertAgentActivity]);

  const syncPipelineContext = useCallback(async (
    sessionId: string,
    payload: {
      pipelineId?: string;
      currentStep?: string;
      currentAgent?: string;
      pipelineStatus?: string;
      context?: Record<string, unknown>;
      event?: {
        stepName: string;
        status: 'pending' | 'running' | 'completed' | 'failed' | 'info';
        agent?: string;
        message?: string;
        metadata?: Record<string, unknown>;
      };
    }
  ): Promise<void> => {
    try {
      const token = localStorage.getItem('token') || '';
      const response = await axios.post(
        `${API_BASE_URL}/chat/sessions/${sessionId}/pipeline-context`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const updatedContext = response.data?.context as PipelineContextSnapshot | undefined;
      if (updatedContext) {
        setPipelineContext(updatedContext);
      }
    } catch {
      // Pipeline context persistence should not block UX.
    }
  }, []);

  const buildAgentActivityFromContext = useCallback((
    context: PipelineContextSnapshot | null,
    history: PipelineContextHistoryEntry[]
  ): AgentActivityItem[] => {
    const items = new Map<string, AgentActivityItem>();

    AGENT_RAIL_ORDER.forEach((name) => {
      items.set(name, { name, status: 'idle' });
    });

    history.forEach((entry) => {
      if (!entry.stepAgent) {
        return;
      }

      const stepStatus = (entry.stepStatus || '').toLowerCase();
      const status: AgentActivityItem['status'] = stepStatus === 'running'
        ? 'running'
        : stepStatus === 'failed'
        ? 'failed'
        : stepStatus === 'completed'
        ? 'completed'
        : 'idle';

      items.set(entry.stepAgent, {
        name: entry.stepAgent,
        status,
        stepName: entry.stepName,
        updatedAt: entry.createdAt,
      });
    });

    if (context?.currentAgent) {
      const isRunning = context.pipelineStatus === 'running';
      const currentStatus: AgentActivityItem['status'] = isRunning ? 'running' : 'completed';
      items.set(context.currentAgent, {
        ...(items.get(context.currentAgent) || { name: context.currentAgent, status: 'idle' as const }),
        status: currentStatus,
        stepName: context.currentStep,
        updatedAt: context.updatedAt,
      });
    }

    return Array.from(items.values()).sort((a, b) => {
      const ai = AGENT_RAIL_ORDER.indexOf(a.name);
      const bi = AGENT_RAIL_ORDER.indexOf(b.name);
      const aw = ai === -1 ? 100 : ai;
      const bw = bi === -1 ? 100 : bi;
      return aw - bw;
    });
  }, []);

  const fetchPipelineContext = useCallback(async (sessionId: string): Promise<void> => {
    try {
      const token = localStorage.getItem('token') || '';
      const response = await axios.get(`${API_BASE_URL}/chat/sessions/${sessionId}/pipeline-context?limit=24`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const context = (response.data?.context || null) as PipelineContextSnapshot | null;
      const history = (response.data?.history || []) as PipelineContextHistoryEntry[];
      setPipelineContext(context);
      setAgentActivity(buildAgentActivityFromContext(context, history));
    } catch {
      // Ignore transient errors while polling live context.
    }
  }, [buildAgentActivityFromContext]);

  useEffect(() => {
    if (initialSessionId && initialSessionId !== activeSessionId) {
      setActiveSessionId(initialSessionId);
      try {
        localStorage.setItem(sessionStorageKey(), initialSessionId);
      } catch {
      }
    }
  }, [initialSessionId, activeSessionId, sessionStorageKey]);

  useEffect(() => {
    if (hasHydratedRef.current) return;

    try {
      if (!initialSessionId) {
        const storedSessionId = localStorage.getItem(sessionStorageKey());
        if (storedSessionId) {
          setActiveSessionId(storedSessionId);
        }
      }

      const rawMessages = localStorage.getItem(chatStorageKey());
      if (rawMessages) {
        const parsed = JSON.parse(rawMessages) as Array<ChatMessageData & { timestamp: string | Date }>;
        setMessages(parsed.map((item) => ({
          ...item,
          timestamp: new Date(item.timestamp),
        })));
      }

      const rawPendingDeploy = localStorage.getItem(pendingDeployStorageKey());
      if (rawPendingDeploy) {
        const parsedPending = JSON.parse(rawPendingDeploy) as PendingDeployContext;
        setPendingDeploy(parsedPending);
      }

      const rawProjectContext = localStorage.getItem(projectContextStorageKey());
      if (rawProjectContext) {
        const parsedProjectContext = JSON.parse(rawProjectContext) as LastProjectContext;
        setLastProjectContext(parsedProjectContext);
      }
    } catch {
      setMessages([]);
      setPendingDeploy(null);
      setLastProjectContext(null);
    }

    hasHydratedRef.current = true;
  }, [chatStorageKey, initialSessionId, pendingDeployStorageKey, projectContextStorageKey, sessionStorageKey]);

  useEffect(() => {
    if (!hasHydratedRef.current) return;
    try {
      if (activeSessionId) {
        localStorage.setItem(sessionStorageKey(), activeSessionId);
      }
    } catch {
    }
  }, [activeSessionId, sessionStorageKey]);

  useEffect(() => {
    hasHydratedRef.current = false;
    setMessages([]);
    setPendingDeploy(null);
    setLastProjectContext(null);
    setActiveSessionId(initialSessionId || null);
  }, [projectId, initialSessionId]);

  useEffect(() => {
    if (!hasHydratedRef.current) return;
    try {
      localStorage.setItem(
        chatStorageKey(),
        JSON.stringify(
          messages.map((message) => ({
            ...message,
            timestamp: message.timestamp instanceof Date ? message.timestamp.toISOString() : message.timestamp,
          }))
        )
      );
    } catch {
    }
  }, [messages, chatStorageKey]);

  useEffect(() => {
    if (!hasHydratedRef.current) return;
    try {
      if (pendingDeploy) {
        localStorage.setItem(pendingDeployStorageKey(), JSON.stringify(pendingDeploy));
      } else {
        localStorage.removeItem(pendingDeployStorageKey());
      }
    } catch {
    }
  }, [pendingDeploy, pendingDeployStorageKey]);

  useEffect(() => {
    if (!hasHydratedRef.current) return;
    try {
      if (lastProjectContext) {
        localStorage.setItem(projectContextStorageKey(), JSON.stringify(lastProjectContext));
      } else {
        localStorage.removeItem(projectContextStorageKey());
      }
    } catch {
    }
  }, [lastProjectContext, projectContextStorageKey]);

  useEffect(() => {
    const loadSessionHistory = async () => {
      if (!activeSessionId) return;

      try {
        const token = localStorage.getItem('token') || '';
        const response = await axios.get(`${API_BASE_URL}/chat/sessions/${activeSessionId}/history?limit=100`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        const history = (response.data?.history || []) as Array<{
          role: 'user' | 'assistant' | 'system';
          content: string;
          timestamp: string;
          metadata?: ChatMessageData['metadata'];
        }>;

        if (!history.length) return;

        const hydratedHistory: ChatMessageData[] = history.map((item, index) => ({
          id: `history-${activeSessionId}-${index}-${Date.parse(item.timestamp) || Date.now()}`,
          role: item.role,
          content: item.content,
          timestamp: new Date(item.timestamp),
          metadata: item.metadata,
        }));

        setMessages((previous) => (hydratedHistory.length > previous.length ? hydratedHistory : previous));
      } catch {
      }
    };

    loadSessionHistory();
  }, [activeSessionId]);

  useEffect(() => {
    if (!activeSessionId) {
      setPipelineContext(null);
      setAgentActivity([]);
      return;
    }

    let disposed = false;

    const loadPipelineState = async () => {
      if (disposed) return;
      await fetchPipelineContext(activeSessionId);
    };

    loadPipelineState();
    const interval = window.setInterval(loadPipelineState, 3000);

    return () => {
      disposed = true;
      window.clearInterval(interval);
    };
  }, [activeSessionId, fetchPipelineContext]);

  const featureCards = [
    {
      icon: '🚀',
      title: 'Build Orchestration',
      description: 'Trigger builds and monitor their progress',
      content: 'Ask Callisto to build services, check build status, and analyze pipeline health in natural language.',
      prompt: 'Build [service-name] for [environment: development/staging/production]'
    },
    {
      icon: '📊',
      title: 'Neo4j Graph Queries',
      description: 'Query and visualize relationships',
      content: 'Request graph visualizations for specific task IDs to explore data relationships and dependencies.',
      prompt: 'Show me the graph for task [task-id]'
    },
    {
      icon: '🔧',
      title: 'MCP Tools Access',
      description: 'Leverage integrated tools',
      content: 'Access Jenkins, Kafka, Redis, and Neo4j tools directly through conversational interface.',
      prompt: 'Query [service-name] dependencies and relationships'
    },
    {
      icon: '📈',
      title: 'Analysis & Insights',
      description: 'Deep system analysis',
      content: 'Ask for dependency analysis, failure patterns, and system health insights powered by AI.',
      prompt: 'Analyze dependencies and failure patterns for [project-name]'
    }
  ];

  const updateMessage = useCallback((id: string, updates: Partial<ChatMessageData>) => {
    setMessages(prev => prev.map(msg => msg.id === id ? { ...msg, ...updates } : msg));
  }, [setMessages]);

  // Get greeting based on time of day
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  // Initialize user name from localStorage
  useEffect(() => {
    const storedName = localStorage.getItem('userName') || 'User';
    setUserName(storedName);
  }, []);

  // Auto-advance carousel
  useEffect(() => {
    const interval = setInterval(() => {
      setCarouselIndex((i) => (i + 1) % featureCards.length);
    }, 5000); // Change card every 5 seconds
    return () => clearInterval(interval);
  }, [featureCards.length]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (onMessagesUpdate && messages.length > 0) {
      const simplifiedMessages = messages.map(m => ({
        role: m.role,
        content: m.content,
        timestamp: m.timestamp,
      }));
      onMessagesUpdate(simplifiedMessages);
    }
  }, [messages, onMessagesUpdate]);

  const scrollToBottom = () => {
    const scrollContainer = messagesEndRef.current?.parentElement;
    if (scrollContainer) {
      scrollContainer.scrollTop = scrollContainer.scrollHeight;
    }
  };

  const extractGitHubUrl = useCallback((text: string): string | null => {
    const urlMatch = text.match(/https?:\/\/github\.com\/[^\s]+/i);
    if (urlMatch?.[0]) {
      return urlMatch[0].replace(/\.git$/i, '').replace(/[),.;]$/, '');
    }

    const simpleMatch = text.match(/\b([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_.-]+)\b/);
    if (simpleMatch?.[1] && simpleMatch?.[2]) {
      return `https://github.com/${simpleMatch[1]}/${simpleMatch[2]}`;
    }

    return null;
  }, []);

  const extractRepoNameFromUrl = useCallback((repoUrl: string): string => {
    const normalized = repoUrl.replace(/\.git$/i, '').replace(/[),.;]$/, '');
    const parts = normalized.split('/').filter(Boolean);
    return parts[parts.length - 1] || 'repository';
  }, []);

  const isRepoDownloadBuildRequest = useCallback((text: string): boolean => {
    const repoUrl = extractGitHubUrl(text);
    if (!repoUrl) return false;
    return /\b(download|clone|build|link|prepare|bootstrap|install|setup)\b/i.test(text);
  }, [extractGitHubUrl]);

  const isArchitectureIacRequest = useCallback((text: string): boolean => {
    return /\b(architecture|iac|terraform|cloudformation|pulumi|bicep|infrastructure|infra|generate\s+(?:iac|terraform|infrastructure)|write\s+(?:iac|terraform))\b/i.test(text);
  }, []);

  const getActiveDownloadedProjectId = useCallback((): string | undefined => {
    return projectLock?.projectId
      || lastProjectContext?.projectId
      || lastProjectContext?.projectName
      || undefined;
  }, [lastProjectContext?.projectId, lastProjectContext?.projectName, projectLock?.projectId]);

  const runRepoBootstrapFlow = useCallback(async (
    assistantMsgId: string,
    userInput: string,
    sessionId: string | null
  ): Promise<void> => {
    const repoUrl = extractGitHubUrl(userInput);
    if (!repoUrl) return;

    const repoName = extractRepoNameFromUrl(repoUrl);
    const token = localStorage.getItem('token') || '';

    setProjectBootstrapInProgress(true);
    setLiveAgentState({
      name: 'Workflow Orchestrator',
      phase: 'running',
      source: 'workflow',
      stepName: `Linking ${repoName}`,
    });

    if (sessionId) {
      await syncPipelineContext(sessionId, {
        currentStep: `Linking ${repoName}`,
        currentAgent: 'Workflow Orchestrator',
        pipelineStatus: 'running',
        context: {
          githubUrl: repoUrl,
          projectName: repoName,
          runBuild: true,
          runTest: true,
        },
        event: {
          stepName: `Linking ${repoName}`,
          status: 'running',
          agent: 'Workflow Orchestrator',
          message: `Downloading ${repoName} and preparing the build pipeline`,
        },
      });
    }

    updateMessage(assistantMsgId, {
      content: `🔗 **Linking project**\n\nDownloading ${repoName} from ${repoUrl} and preparing the build pipeline...`,
      isStreaming: true,
      metadata: { type: 'info' },
    });

    try {
      const response = await axios.post(`${API_BASE_URL}/agent/service-agents/execute`, {
        agentId: 'master-agent',
        input: {
          repoUrl,
          githubUrl: repoUrl,
          serviceName: repoName,
          commitHash: 'main',
          environment: 'development',
          runArchitecture: true,
          runBuild: true,
          runTest: true,
          runDeploy: false,
          runProjectDownload: true,
          projectId: repoName,
          requestedBy: 'chat-ui',
        },
      }, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const result = response.data as {
        success: boolean;
        summary?: string;
        error?: string;
        data?: {
          steps?: Array<{
            agentId?: string;
            success?: boolean;
            summary?: string;
            error?: string;
            data?: Record<string, unknown>;
          }>;
        };
      };

      const steps = result.data?.steps || [];
      const downloadStep = steps.find((step) => step.agentId === 'project-download-agent' && step.data);
      const buildStep = steps.find((step) => step.agentId === 'build-agent' && step.data);
      const testStep = steps.find((step) => step.agentId === 'test-agent' && step.data);
      const resolvedProjectId = (downloadStep?.data?.projectId as string | undefined)
        || (downloadStep?.data?.localPath as string | undefined)?.split(/[\\/]/).filter(Boolean).pop()
        || repoName;

      if (sessionId) {
        await lockProjectForSession(sessionId, resolvedProjectId);
      }

      const projectStatus = downloadStep?.success
        ? `Downloaded ${repoName} and linked it to this chat session.`
        : `Project bootstrap completed with warnings for ${repoName}.`;
      const buildStatus = buildStep?.success
        ? `Build agent ran successfully.`
        : buildStep?.error
        ? `Build agent reported: ${buildStep.error}`
        : 'Build agent did not produce a build step.';
      const testStatus = testStep?.success
        ? 'Test agent ran successfully.'
        : testStep?.error
        ? `Test agent reported: ${testStep.error}`
        : 'Test agent did not produce a test step.';

      if (sessionId) {
        await syncPipelineContext(sessionId, {
          pipelineId: resolvedProjectId,
          currentStep: testStep?.success || testStep?.error ? 'Testing repository' : 'Building repository',
          currentAgent: testStep?.success || testStep?.error ? 'Test Agent' : 'Build Agent',
          pipelineStatus: result.success ? 'completed' : 'failed',
          context: {
            githubUrl: repoUrl,
            projectId: resolvedProjectId,
            repoName,
            downloadStatus: downloadStep?.success ? 'completed' : 'warning',
            buildStatus: buildStep?.success ? 'completed' : buildStep?.error ? 'failed' : 'missing',
            testStatus: testStep?.success ? 'completed' : testStep?.error ? 'failed' : 'missing',
          },
          event: {
            stepName: testStep?.success || testStep?.error ? 'Test Agent' : 'Build Agent',
            status: result.success ? 'completed' : 'failed',
            agent: testStep?.success || testStep?.error ? 'Test Agent' : 'Build Agent',
            message: testStep?.success || testStep?.error ? testStatus : buildStatus,
            metadata: {
              repoUrl,
              projectId: resolvedProjectId,
            },
          },
        });
      }

      const finalSummary = [
        `✅ **Project linked**`,
        '',
        projectStatus,
        buildStatus,
        testStatus,
        '',
        result.summary || 'Master agent finished processing the repository request.',
      ].join('\n');

      updateMessage(assistantMsgId, {
        content: finalSummary,
        isStreaming: false,
        metadata: {
          type: result.success ? 'build_status' : 'info',
        },
      });

      setLastProjectContext({
        projectId: resolvedProjectId,
        githubUrl: repoUrl,
        branch: 'main',
        deployTarget: 'docker',
        environment: 'development',
        projectName: repoName,
        architecture: buildStep?.summary,
        summary: result.summary,
        updatedAt: Date.now(),
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      updateMessage(assistantMsgId, {
        content: `❌ **Failed to download/build project**\n\n${message}`,
        isStreaming: false,
        metadata: { type: 'error' },
      });
    } finally {
      setProjectBootstrapInProgress(false);
      setLiveAgentState(null);
    }
  }, [extractGitHubUrl, extractRepoNameFromUrl, lockProjectForSession, setLiveAgentState, syncPipelineContext, updateMessage]);

  const runArchitectureIacFlow = useCallback(async (
    assistantMsgId: string,
    userInput: string,
    sessionId: string | null
  ): Promise<void> => {
    const targetProjectId = getActiveDownloadedProjectId();
    const repoUrl = lastProjectContext?.githubUrl || extractGitHubUrl(userInput);
    const format = /\b(pulumi|cloudformation|bicep|yaml)\b/i.test(userInput)
      ? (userInput.match(/\b(pulumi|cloudformation|bicep|yaml)\b/i)?.[1]?.toLowerCase() as ProvisioningFormat | undefined)
      : 'terraform';

    if (!repoUrl || !targetProjectId) {
      updateMessage(assistantMsgId, {
        content: '❌ I need a downloaded project and its repository context before I can generate IaC files. Please download the project first, then ask me to generate Terraform.',
        isStreaming: false,
        metadata: { type: 'error' },
      });
      return;
    }

    setProjectBootstrapInProgress(true);
    setLiveAgentState({
      name: 'Architecture Decision Agent',
      phase: 'running',
      source: 'workflow',
      stepName: 'Analyzing repository architecture',
    });

    try {
      if (sessionId) {
        await syncPipelineContext(sessionId, {
          currentStep: 'Analyzing repository architecture',
          currentAgent: 'Architecture Decision Agent',
          pipelineStatus: 'running',
          context: {
            projectId: targetProjectId,
            githubUrl: repoUrl,
            requestedFormat: format,
          },
          event: {
            stepName: 'Analyze architecture',
            status: 'running',
            agent: 'Architecture Decision Agent',
            message: 'Inspecting the downloaded project to choose the IaC strategy',
          },
        });
      }

      updateMessage(assistantMsgId, {
        content: `🔎 **Analyzing architecture**\n\nInspecting ${targetProjectId} before generating ${format} IaC files...`,
        isStreaming: true,
        metadata: { type: 'info' },
      });

      const token = localStorage.getItem('token') || '';
      const architectureResponse = await axios.post(`${API_BASE_URL}/agent/service-agents/execute`, {
        agentId: 'architecture-decision-agent',
        input: {
          githubUrl: repoUrl,
          projectId: targetProjectId,
          environment: 'development',
        },
      }, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const architectureResult = architectureResponse.data as {
        success: boolean;
        summary?: string;
        error?: string;
        data?: Record<string, unknown>;
      };

      const architectureSummary = architectureResult.summary || 'Architecture analysis completed';

      setLiveAgentState({
        name: 'IaC Generator Agent',
        phase: 'running',
        source: 'workflow',
        stepName: `Generating ${format} files`,
      });

      if (sessionId) {
        await syncPipelineContext(sessionId, {
          currentStep: `Generating ${format} IaC`,
          currentAgent: 'IaC Generator Agent',
          pipelineStatus: 'running',
          context: {
            projectId: targetProjectId,
            githubUrl: repoUrl,
            architectureSummary,
            requestedFormat: format,
          },
          event: {
            stepName: 'Generate IaC',
            status: 'running',
            agent: 'IaC Generator Agent',
            message: 'Writing Terraform files into the downloaded repository',
          },
        });
      }

      const iacResponse = await axios.post(`${API_BASE_URL}/agent/service-agents/execute`, {
        agentId: 'iac-generator-agent',
        input: {
          projectId: targetProjectId,
          format: format || 'terraform',
        },
      }, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const iacResult = iacResponse.data as {
        success: boolean;
        summary?: string;
        error?: string;
        data?: {
          output?: { directory?: string; files?: string[] };
          templateContext?: { resourceType?: string; docUrl?: string; format?: string };
          architecture?: { primaryArchitecture?: string; deployTarget?: string };
        };
      };

      const outputFiles = iacResult.data?.output?.files || [];
      const outputDirectory = iacResult.data?.output?.directory || 'infra/terraform';

      const summary = [
        '✅ **Architecture analyzed and IaC generated**',
        '',
        `Architecture: ${architectureSummary}`,
        `IaC: ${iacResult.summary || 'Terraform files written'}`,
        `Location: ${outputDirectory}`,
        outputFiles.length > 0 ? `Files: ${outputFiles.map((file) => String(file).split(/[\\/]/).pop() || file).join(', ')}` : 'Files: main.tf, variables.tf, outputs.tf, terraform.tfvars.example',
      ].join('\n');

      updateMessage(assistantMsgId, {
        content: summary,
        isStreaming: false,
        metadata: {
          type: iacResult.success ? 'build_status' : 'error',
        },
      });

      if (sessionId) {
        await syncPipelineContext(sessionId, {
          currentStep: 'IaC generation completed',
          currentAgent: 'IaC Generator Agent',
          pipelineStatus: iacResult.success ? 'completed' : 'failed',
          context: {
            projectId: targetProjectId,
            githubUrl: repoUrl,
            architectureSummary,
            outputDirectory,
            outputFiles,
          },
          event: {
            stepName: 'IaC generation completed',
            status: iacResult.success ? 'completed' : 'failed',
            agent: 'IaC Generator Agent',
            message: iacResult.summary,
            metadata: {
              outputDirectory,
              outputFiles,
            },
          },
        });
      }

      setLastProjectContext((previous) => ({
        projectId: targetProjectId,
        githubUrl: repoUrl,
        branch: previous?.branch || 'main',
        deployTarget: previous?.deployTarget || 'docker',
        environment: previous?.environment || 'development',
        projectName: previous?.projectName || targetProjectId,
        architecture: architectureSummary,
        summary: iacResult.summary,
        updatedAt: Date.now(),
      }));

      if (sessionId) {
        await appendMessageToSession(sessionId, 'assistant', summary, {
          type: iacResult.success ? 'build_status' : 'error',
        });
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      updateMessage(assistantMsgId, {
        content: `❌ **Failed to analyze architecture or generate IaC**\n\n${message}`,
        isStreaming: false,
        metadata: { type: 'error' },
      });
      if (sessionId) {
        await appendMessageToSession(sessionId, 'assistant', `❌ **Failed to analyze architecture or generate IaC**\n\n${message}`, { type: 'error' });
      }
    } finally {
      setLiveAgentState(null);
      setProjectBootstrapInProgress(false);
    }
  }, [appendMessageToSession, extractGitHubUrl, getActiveDownloadedProjectId, lastProjectContext?.githubUrl, setLiveAgentState, syncPipelineContext, updateMessage]);

  const extractDeployDetails = useCallback((text: string): Partial<DeployIntent> => {
    const branchMatch = text.match(/\bbranch\s*[:=]?\s*([a-zA-Z0-9._/-]+)\b/i);
    const urls = text.match(/https?:\/\/[^\s)]+/gi) || [];
    const documentationUrls = urls
      .map((url) => url.replace(/[),.;]$/, ''))
      .filter((url) => !/github\.com/i.test(url));
    const docsTarget = documentationUrls.length ? inferDeployTargetFromDocs(documentationUrls) : undefined;

    const explicitGcpTargetMatch = text.match(/\bgcp\s*\(\s*(cloud-run|cloud\s*run|gke|app-engine|app\s*engine)\s*\)/i)
      || text.match(/\b(cloud-run|cloud\s*run|gke|app-engine|app\s*engine)\b/i);
    const explicitGcpTarget = explicitGcpTargetMatch?.[1]
      ? explicitGcpTargetMatch[1].toLowerCase().replace(/\s+/g, '-')
      : undefined;
    const explicitTargetMatch = text.match(/\b(?:to|on|into)\s+(azure|aws|gcp|google\s+cloud(?:\s+platform)?|cloud-run|cloud\s*run|gke|app-engine|app\s*engine|kubernetes|k8s|docker)\b/i);
    const explicitTarget = explicitTargetMatch?.[1]
      ? normalizeDeployTarget(explicitTargetMatch[1].toLowerCase().replace(/\s+/g, '-'))
      : undefined;
    const mentionsAzureOrAws = /\b(azure|aws|amazon\s+web\s+services)\b/i.test(text);
    const mentionsGcp = /\b(gcp|google\s+cloud(?:\s+platform)?|google\s+clod(?:\s+platform)?|cloud\s+platform)\b/i.test(text);

    const inferredTarget = text.match(/\b(?:to|on|into)\s+([a-z0-9_-]{2,})\b/i)?.[1]?.toLowerCase();
    const rawTarget = explicitTarget
      ? explicitTarget
      : explicitGcpTarget
      ? explicitGcpTarget
      : docsTarget
      ? docsTarget
      : mentionsGcp && !mentionsAzureOrAws
      ? 'cloud-run'
      : /\b(kubernetes|k8s|kubectl|cluster|locally|local)\b/i.test(text)
      ? 'kubernetes'
      : /\b(docker|container)\b/i.test(text)
      ? 'docker'
      : inferredTarget && !['prod', 'production', 'stage', 'staging', 'dev', 'development', 'platform'].includes(inferredTarget)
      ? inferredTarget
      : undefined;

    const environment: DeploymentEnvironment =
      /\b(prod|production)\b/i.test(text)
        ? 'production'
        : /\b(stage|staging)\b/i.test(text)
        ? 'staging'
        : 'development';

    const namespaceMatch = text.match(/\bnamespace\s+([a-z0-9-]+)\b/i);
    const replicaMatch = text.match(/\b(\d+)\s+replicas?\b/i);
    const replicaCount = replicaMatch?.[1] ? Number(replicaMatch[1]) : undefined;
    const provisioningFormat: ProvisioningFormat | undefined = /\b(terraform|iac)\b/i.test(text)
      ? 'terraform'
      : /\bpulumi\b/i.test(text)
      ? 'pulumi'
      : /\b(cloudformation|cfn)\b/i.test(text)
      ? 'cloudformation'
      : /\bbicep\b/i.test(text)
      ? 'bicep'
      : /\b(helm|yaml|yml|manifest)\b/i.test(text)
      ? 'yaml'
      : undefined;

    const labeledProjectMatch = text.match(/\b(?:gcp[_\s-]*)?project(?:[_\s-]*id)?\s*[:=]\s*([a-z][a-z0-9-]{4,61})\b/i);
    const usingInMatch = text.match(/\busing\s+([a-z][a-z0-9-]{4,61})\s+in\s+([a-z]+(?:-[a-z0-9]+)+)\b/i);
    const labeledRegionMatch = text.match(/\b(?:gcp[_\s-]*)?region\s*[:=]\s*([a-z]+(?:-[a-z0-9]+)+)\b/i);
    const regionInTextMatch = text.match(/\b([a-z]+(?:-[a-z0-9]+){1,3})\b/i);

    const cloudProjectId = usingInMatch?.[1] || labeledProjectMatch?.[1];
    const cloudRegion = usingInMatch?.[2] || labeledRegionMatch?.[1] || (/\b(us|europe|asia|australia|northamerica|southamerica)-[a-z0-9-]+\b/i.test(text) ? regionInTextMatch?.[1] : undefined);

    const integrationIds = new Set<string>();
    const explicitIntegrationMatches = text.matchAll(/\bintegration(?:-id)?\s*[:=]?\s*([a-zA-Z0-9_-]+)/gi);
    for (const match of explicitIntegrationMatches) {
      if (match[1]) {
        integrationIds.add(match[1]);
      }
    }

    const integrationListMatch = text.match(/\bintegrations?\s*[:=]\s*([a-zA-Z0-9_, -]+)/i);
    if (integrationListMatch?.[1]) {
      integrationListMatch[1]
        .split(/[\s,]+/)
        .map((item) => item.trim())
        .filter((item) => item.length > 1)
        .forEach((item) => integrationIds.add(item));
    }

    const credentialSecretNames = new Set<string>();
    const secretNameMatches = text.matchAll(/\b(?:secret(?:s)?(?:\s+names?)?|use\s+secrets?)\s*[:=]?\s*([A-Z][A-Z0-9_,-\s]+)/gi);
    for (const match of secretNameMatches) {
      const value = match[1];
      if (!value) {
        continue;
      }
      value
        .split(/[\s,]+/)
        .map((item) => item.trim())
        .filter((item) => /^[A-Z][A-Z0-9_]+$/.test(item))
        .forEach((item) => credentialSecretNames.add(item));
    }

    const domainMatch = text.match(/\b(?:custom\s+domain|domain)\s*[:=]?\s*([a-z0-9.-]+\.[a-z]{2,})\b/i)
      || text.match(/\b(?:for|with)\s+([a-z0-9.-]+\.[a-z]{2,})\b/i);

    const gcpAuthConfirmed = /\b(gcloud\s+auth\s+login\s+done|already\s+authenticated|already\s+signed\s+in|credentials\s+ready|auth\s+complete)\b/i.test(text)
      ? true
      : undefined;

    const normalizedTarget = rawTarget ? normalizeDeployTarget(rawTarget) : undefined;
    const docs = documentationUrls.length ? documentationUrls : undefined;

    return {
      branch: branchMatch?.[1],
      deployTarget: normalizedTarget,
      environment,
      namespace: namespaceMatch?.[1],
      replicaCount: replicaCount && Number.isFinite(replicaCount) ? replicaCount : undefined,
      integrationIds: integrationIds.size ? Array.from(integrationIds) : undefined,
      documentationUrls: docs,
      cloudProjectId,
      cloudRegion,
      credentialSecretNames: credentialSecretNames.size ? Array.from(credentialSecretNames) : undefined,
      provisioningFormat,
      customDomain: domainMatch?.[1],
      gcpAuthConfirmed,
    };
  }, [inferDeployTargetFromDocs, normalizeDeployTarget]);

  const mergeDeployIntent = useCallback((base: DeployIntent, updates: Partial<DeployIntent>): DeployIntent => {
    const merged: DeployIntent = {
      ...base,
      ...updates,
      deployTarget: normalizeDeployTarget(updates.deployTarget || base.deployTarget),
      integrationIds: Array.from(new Set([...(base.integrationIds || []), ...(updates.integrationIds || [])])),
      documentationUrls: Array.from(new Set([...(base.documentationUrls || []), ...(updates.documentationUrls || [])])),
      credentialSecretNames: Array.from(new Set([...(base.credentialSecretNames || []), ...(updates.credentialSecretNames || [])])),
      gcpAuthConfirmed: Boolean(base.gcpAuthConfirmed || updates.gcpAuthConfirmed),
    };

    if (isGcpLikeTarget(merged.deployTarget) && (!merged.documentationUrls || merged.documentationUrls.length === 0)) {
      merged.documentationUrls = [DEFAULT_GCP_DOCS_URL];
    }

    return merged;
  }, [isGcpLikeTarget, normalizeDeployTarget]);

  const getMissingDeployRequirements = useCallback((intent: DeployIntent): string[] => {
    const missing: string[] = [];
    const hasContextSources = Boolean(intent.documentationUrls?.length || intent.integrationIds?.length);

    if (isGcpLikeTarget(intent.deployTarget) && !hasContextSources) {
      if (!intent.cloudProjectId) missing.push('cloudProjectId');
      if (!intent.cloudRegion) missing.push('cloudRegion');
      if (!intent.gcpAuthConfirmed) missing.push('gcpAuthConfirmed');
    }

    return missing;
  }, [isGcpLikeTarget]);

  const formatMissingRequirementsPrompt = useCallback((missing: string[], intent: DeployIntent): string => {
    const lines: string[] = [
      'Before I execute the full deployment pipeline, I need a few details:',
      '',
    ];

    if (missing.includes('cloudProjectId')) {
      lines.push('- GCP project id (example: project-id: my-prod-12345)');
    }
    if (missing.includes('cloudRegion')) {
      lines.push('- GCP region (example: region: us-central1)');
    }
    if (missing.includes('gcpAuthConfirmed')) {
      lines.push('- Confirm auth by running `gcloud auth login` locally, then reply: auth complete');
    }

    if (!intent.customDomain) {
      lines.push('- Optional custom domain (example: domain: api.example.com)');
    }

    lines.push('');
    lines.push('I will then run: download -> architecture analysis -> build -> test -> docs crawl -> IaC proposal -> provisioning/deploy commands -> domain mapping.');
    return lines.join('\n');
  }, []);

  const parseDeployIntent = useCallback((text: string): DeployIntent | null => {
    const githubUrl = extractGitHubUrl(text);
    if (!githubUrl) return null;

    const isDeployIntent = DEPLOY_INTENT_REGEX.test(text) || PIPELINE_INTENT_REGEX.test(text);
    if (!isDeployIntent) return null;

    const details = extractDeployDetails(text);
    const deployTarget = details.deployTarget || 'docker';

    const intent: DeployIntent = {
      githubUrl,
      branch: details.branch,
      deployTarget,
      environment: details.environment || 'development',
      namespace: details.namespace,
      replicaCount: details.replicaCount,
      integrationIds: details.integrationIds,
      documentationUrls: details.documentationUrls,
      cloudProjectId: details.cloudProjectId,
      cloudRegion: details.cloudRegion,
      provisioningFormat: details.provisioningFormat,
      customDomain: details.customDomain,
      gcpAuthConfirmed: details.gcpAuthConfirmed,
    };

    return mergeDeployIntent(intent, {});
  }, [extractGitHubUrl, extractDeployDetails, mergeDeployIntent]);

  const inferAgentFromStepName = useCallback((stepName: string): string => {
    const normalized = stepName.toLowerCase();
    if (normalized.includes('clone')) return 'Repository Agent';
    if (normalized.includes('analy')) return 'Architecture Agent';
    if (normalized.includes('build')) return 'Build Agent';
    if (normalized.includes('test')) return 'Test Agent';
    if (normalized.includes('deploy')) return 'Deployment Agent';
    return 'Workflow Agent';
  }, []);

  const shouldInjectProjectContext = useCallback((text: string): boolean => {
    if (!lastProjectContext) return false;

    const lower = text.toLowerCase();
    const explicitRepo = /https?:\/\/github\.com\//i.test(text);
    if (explicitRepo) return false;

    const followUpSignals = /(above|earlier|previous|provided|this project|that project|same project|same repo)/i.test(text);
    const projectQuestions = /(folder structure|project structure|directory structure|module structure|architecture|stack|repo structure|codebase)/i.test(text);

    return followUpSignals || projectQuestions;
  }, [lastProjectContext]);

  const buildProjectContextPrompt = useCallback((): string | undefined => {
    if (!lastProjectContext) return undefined;

    const lines = [
      `Repository: ${lastProjectContext.githubUrl}`,
      `Branch: ${lastProjectContext.branch || 'main'}`,
      `Last deploy target: ${lastProjectContext.deployTarget || 'unknown'}`,
      `Environment: ${lastProjectContext.environment || 'development'}`,
    ];

    if (lastProjectContext.projectName) {
      lines.push(`Project name: ${lastProjectContext.projectName}`);
    }
    if (lastProjectContext.architecture) {
      lines.push(`Architecture chosen: ${lastProjectContext.architecture}`);
    }
    if (lastProjectContext.summary) {
      lines.push(`Latest workflow summary: ${lastProjectContext.summary}`);
    }

    lines.push('Answer repository follow-up questions with this context first; do not ask the user to restate stack/framework unless they explicitly switch repositories.');
    lines.push('For folder/module structure questions, provide a project-specific structure based on known context and clearly label assumptions if exact tree data is unavailable.');
    lines.push('Use this active project context for follow-up questions unless the user explicitly switches repositories.');

    return lines.join('\n');
  }, [lastProjectContext]);

  const addMessage = (role: 'user' | 'assistant' | 'system', content: string, metadata?: ChatMessageData['metadata']) => {
    const id = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

    const newMessage: ChatMessageData = {
      id,
      role,
      content,
      timestamp: new Date(),
      metadata
    };
    setMessages(prev => [...prev, newMessage]);
    return newMessage.id;
  };

  const renderWorkflowProgress = (intent: DeployIntent, steps: Array<{ name: string; status: 'running' | 'completed' | 'failed'; error?: string }>, warnings: string[]) => {
    const plannedStages = [
      '1. Download repository',
      '2. Analyze architecture and prerequisites',
      '3. Build project artifacts',
      '4. Run automated tests',
      '5. Crawl provider documentation',
      '6. Propose IaC template',
      '7. Provision minimal runtime and deploy',
      '8. Configure custom domain (if provided)',
    ];

    const progressLines = steps.length
      ? steps.map((step) => {
          const icon = step.status === 'completed' ? '✅' : step.status === 'failed' ? '❌' : '⏳';
          return `${icon} ${step.name}${step.error ? ` - ${step.error}` : ''}`;
        })
      : ['⏳ Waiting for first step...'];

    const warningBlock = warnings.length
      ? `\n\n**Warnings**\n${warnings.map((warning) => `- ${warning}`).join('\n')}`
      : '';

    return [
      `🚀 **Pipeline executing for ${intent.githubUrl}**`,
      '',
      `Target: ${intent.deployTarget} | Environment: ${intent.environment}`,
      '',
      '**Planned Stages**',
      ...plannedStages,
      '',
      '**Live Progress**',
      ...progressLines,
      warningBlock,
    ].join('\n');
  };

  const buildWorkflowSummary = (workflowResult: any, intent: DeployIntent): string => {
    const stepSummary = Array.isArray(workflowResult.steps)
      ? workflowResult.steps
          .map((step: any) => {
            const statusIcon = step.status === 'completed' ? '✅' : step.status === 'failed' ? '❌' : '⏳';
            return `${statusIcon} ${step.name} (${step.status})`;
          })
          .join('\n')
      : '';

    const architectureSection = workflowResult.architecture
      ? [
          `Detected: ${Array.isArray(workflowResult.architecture.detected) && workflowResult.architecture.detected.length
            ? workflowResult.architecture.detected
                .map((item: any) => {
                  const rawScore = Number(item.score || 0);
                  const percent = rawScore <= 1 ? Math.round(rawScore * 100) : Math.round(rawScore);
                  return `${item.architecture} (${percent}%)`;
                })
                .join(', ')
            : 'N/A'}`,
          `Chosen: ${workflowResult.architecture.chosen || 'N/A'}`,
          `Reason: ${workflowResult.architecture.reason || 'N/A'}`,
        ].join('\n')
      : 'Not available';

    const buildSummary = workflowResult.build
      ? `${workflowResult.build.status || 'unknown'} - ${workflowResult.build.summary || ''}`
      : 'Not available';
    const testSummary = workflowResult.test
      ? `${workflowResult.test.status || 'unknown'} - ${workflowResult.test.summary || ''}`
      : 'Not available';
    const deploymentUrl = workflowResult.deployment?.deploymentUrl || 'Not provided';

    const setupCommands = Array.isArray(workflowResult.deployment?.setupCommands)
      ? workflowResult.deployment.setupCommands.slice(0, 20).join('\n')
      : '';

    const rollbackSummary = Array.isArray(workflowResult.deployment?.rollbackSteps) && workflowResult.deployment.rollbackSteps.length
      ? workflowResult.deployment.rollbackSteps.map((step: string, idx: number) => `${idx + 1}. ${step}`).join('\n')
      : 'Not provided';

    const docsSummary = Array.isArray(workflowResult.deployment?.documentationSources) && workflowResult.deployment.documentationSources.length
      ? workflowResult.deployment.documentationSources.map((source: string) => `- ${source}`).join('\n')
      : '- Not provided';

    const iacSummary = workflowResult.deployment?.generatedTemplate?.content
      ? `\n\n**Proposed IaC (${workflowResult.deployment?.generatedTemplate?.format || 'template'})**\n\n\`\`\`${workflowResult.deployment?.generatedTemplate?.format || 'hcl'}\n${String(workflowResult.deployment.generatedTemplate.content).slice(0, 3000)}\n\`\`\``
      : '\n\n**Proposed IaC**\nNot generated from provider docs. Pass docs/integration source to improve IaC output.';

    const domainSummary = intent.customDomain
      ? `\n\n**Custom Domain**\nRequested: ${intent.customDomain}`
      : '';

    const commandsSection = setupCommands
      ? `\n\n**Provision/Deploy Commands**\n\n\`\`\`bash\n${setupCommands}\n\`\`\``
      : '';

    const warningSection = workflowResult.deployment?.warning
      ? `\n\n**Deployment Notes**\n${workflowResult.deployment.warning}`
      : '';

    const statusTitle = workflowResult.success ? '✅ **Autonomous workflow completed**' : '❌ **Autonomous workflow failed**';
    const summaryText = workflowResult.summary || workflowResult.error || 'Unknown status';

    return `${statusTitle}\n\n${summaryText}\n\n**Architecture**\n${architectureSection}\n\n**Build/Test Results**\nBuild: ${buildSummary}\nTest: ${testSummary}\n\n**Documentation Sources**\n${docsSummary}\n\n**Deployment URL**\n${deploymentUrl}${commandsSection}${iacSummary}${domainSummary}${warningSection}\n\n**Rollback Steps**\n${rollbackSummary}\n\n**Steps**\n${stepSummary}`;
  };

  const executeDeployWorkflow = async (
    assistantMsgId: string,
    intent: DeployIntent,
    sessionId: string | null
  ): Promise<any> => {
    const warnings: string[] = [];
    const steps: Array<{ name: string; status: 'running' | 'completed' | 'failed'; error?: string }> = [];

    const upsertStep = (name: string, status: 'running' | 'completed' | 'failed', error?: string, agent?: string) => {
      const index = steps.findIndex((step) => step.name === name);
      if (index === -1) {
        steps.push({ name, status, error });
      } else {
        steps[index] = { name, status, error };
      }

      if (status === 'running') {
        setLiveAgentState({
          name: agent || inferAgentFromStepName(name),
          phase: 'running',
          source: 'workflow',
          stepName: name,
        });
      }

      if (sessionId) {
        void syncPipelineContext(sessionId, {
          pipelineId: undefined,
          currentStep: name,
          currentAgent: agent || inferAgentFromStepName(name),
          pipelineStatus: status === 'failed' ? 'failed' : 'running',
          context: {
            lastError: error || undefined,
          },
          event: {
            stepName: name,
            status,
            agent: agent || inferAgentFromStepName(name),
            message: error,
          },
        });
      }

      updateMessage(assistantMsgId, {
        content: renderWorkflowProgress(intent, [...steps], [...warnings]),
        isStreaming: true,
      });
    };

    setLiveAgentState({
      name: 'Workflow Orchestrator',
      phase: 'running',
      source: 'workflow',
    });

    if (sessionId) {
      await syncPipelineContext(sessionId, {
        currentStep: 'Workflow initialized',
        currentAgent: 'Workflow Orchestrator',
        pipelineStatus: 'running',
        context: {
          githubUrl: intent.githubUrl,
          deployTarget: intent.deployTarget,
          environment: intent.environment,
        },
        event: {
          stepName: 'Workflow initialized',
          status: 'running',
          agent: 'Workflow Orchestrator',
          message: `Pipeline started for ${intent.githubUrl}`,
        },
      });
    }

    updateMessage(assistantMsgId, {
      content: renderWorkflowProgress(intent, [], []),
      isStreaming: true,
    });

    const token = localStorage.getItem('token') || '';
    const response = await fetch(`${API_BASE_URL}/workflow/execute`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        githubUrl: intent.githubUrl,
        branch: intent.branch,
        environment: intent.environment,
        deployTarget: intent.deployTarget,
        namespace: intent.namespace || 'default',
        replicaCount: intent.replicaCount || 1,
        skipTests: false,
        applyKubernetesManifests: true,
        waitForRollout: true,
        autoCreateNamespace: true,
        integrationIds: intent.integrationIds,
        documentationUrls: intent.documentationUrls,
        cloudProjectId: intent.cloudProjectId,
        cloudRegion: intent.cloudRegion,
        provisioningFormat: intent.provisioningFormat || 'terraform',
        customDomain: intent.customDomain,
        credentials: {
          gcp: isGcpLikeTarget(intent.deployTarget) ? (intent.credentialSecretNames || getLocalSecretNames()).join(',') : undefined,
          aws: intent.deployTarget === 'aws' ? (intent.credentialSecretNames || getLocalSecretNames()).join(',') : undefined,
          kubernetes: intent.deployTarget === 'kubernetes' || intent.deployTarget === 'gke'
            ? (intent.credentialSecretNames || getLocalSecretNames()).join(',')
            : undefined,
        },
      }),
      signal: abortControllerRef.current?.signal,
    });

    if (!response.ok || !response.body) {
      throw new Error(`HTTP ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let finalResult: any = null;
    let buffer = '';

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

          if (payload.type === 'step:started' && payload.step?.name) {
            upsertStep(payload.step.name, 'running', undefined, payload.step.agent);
          }

          if (payload.type === 'step:completed' && payload.step?.name) {
            upsertStep(payload.step.name, 'completed', undefined, payload.step.agent);
          }

          if (payload.type === 'step:failed' && payload.step?.name) {
            upsertStep(payload.step.name, 'failed', payload.error || payload.step?.error, payload.step.agent);
          }

          if (payload.type === 'warning' && Array.isArray(payload.warnings)) {
            payload.warnings.forEach((warning: any) => {
              if (warning?.message) {
                warnings.push(`${warning.message}${warning.suggestedFix ? ` (fix: ${warning.suggestedFix})` : ''}`);
              }
            });
            updateMessage(assistantMsgId, {
              content: renderWorkflowProgress(intent, [...steps], [...warnings]),
              isStreaming: true,
            });
          }

          if (payload.type === 'workflow:completed') {
            finalResult = payload.result;
          }

          if (payload.type === 'workflow:started' && payload.pipelineId && typeof payload.pipelineId === 'string') {
            onPipelineStarted?.(payload.pipelineId);
          }
        } catch { /* empty */ }
      }
    }

    if (!finalResult) {
      throw new Error('Workflow stream ended without a final result');
    }

    const finalMessage = buildWorkflowSummary(finalResult, intent);
    updateMessage(assistantMsgId, {
      content: finalMessage,
      isStreaming: false,
      metadata: { type: finalResult.success ? 'build_status' : 'error' },
    });

      if (typeof finalResult.pipelineId === 'string' && finalResult.pipelineId.length > 0) {
        onPipelineStarted?.(finalResult.pipelineId);
      }

    setLiveAgentState({
      name: finalResult.success ? 'Workflow Complete' : 'Workflow Failed',
      phase: 'idle',
      source: 'workflow',
    });

    if (sessionId) {
      await syncPipelineContext(sessionId, {
        currentStep: finalResult.success ? 'Workflow completed' : 'Workflow failed',
        currentAgent: finalResult.success ? 'Workflow Complete' : 'Workflow Failed',
        pipelineStatus: finalResult.success ? 'completed' : 'failed',
        context: {
          summary: finalResult.summary,
          deploymentUrl: finalResult.deployment?.deploymentUrl,
          architecture: finalResult.architecture?.chosen,
        },
        event: {
          stepName: finalResult.success ? 'Workflow completed' : 'Workflow failed',
          status: finalResult.success ? 'completed' : 'failed',
          agent: finalResult.success ? 'Workflow Complete' : 'Workflow Failed',
          message: finalResult.summary,
        },
      });
    }

    if (sessionId) {
      await appendMessageToSession(sessionId, 'assistant', finalMessage, {
        type: finalResult.success ? 'build_status' : 'error',
      });
    }

    return finalResult;
  };

  interface CompoundWorkflowStep {
    type: 'download' | 'architecture' | 'iac' | 'deploy' | 'docs';
    priority: number;
    detected: boolean;
  }

  const detectCompoundWorkflow = useCallback((text: string): CompoundWorkflowStep[] => {
    const steps: CompoundWorkflowStep[] = [];

    // Check for download/build intent
    if (isRepoDownloadBuildRequest(text)) {
      steps.push({ type: 'download', priority: 1, detected: true });
    }

    // Check for architecture/IaC intent
    if (isArchitectureIacRequest(text)) {
      steps.push({ type: 'architecture', priority: 2, detected: true });
      steps.push({ type: 'iac', priority: 2, detected: true });
    }

    // Check for deployment intent
    const deployIntent = parseDeployIntent(text);
    if (deployIntent) {
      steps.push({ type: 'deploy', priority: 3, detected: true });
    }

    // Check for docs intent (URLs or explicit request)
    const urls = text.match(/https?:\/\/[^\s)]+/gi) || [];
    const nonGithubUrls = urls.filter((url) => !/github\.com/i.test(url));
    if (nonGithubUrls.length > 0 || /\b(document|doc|docs|read|research|analyze)\b/i.test(text)) {
      steps.push({ type: 'docs', priority: 2.5, detected: true });
    }

    // Sort by priority
    return steps.sort((a, b) => a.priority - b.priority);
  }, [isRepoDownloadBuildRequest, isArchitectureIacRequest, parseDeployIntent]);

  const processAIMessage = async (userInput: string) => {
    setIsTyping(true);

    const assistantMsgId = addMessage('assistant', '', {});
    setStreamingMessageId(assistantMsgId);
    updateMessage(assistantMsgId, { isStreaming: true });

    const sessionId = await ensureSession();

    // Detect compound workflow (multi-step execution)
    const workflowSteps = detectCompoundWorkflow(userInput);
    
    if (workflowSteps.length > 1) {
      // Multi-step workflow detected
      try {
        if (sessionId) {
          await appendMessageToSession(sessionId, 'user', userInput);
        }

        // Execute download first if present
        if (workflowSteps.some(s => s.type === 'download')) {
          await runRepoBootstrapFlow(assistantMsgId, userInput, sessionId);
        }

        // Execute architecture + IaC if present
        if (workflowSteps.some(s => s.type === 'architecture' || s.type === 'iac')) {
          await runArchitectureIacFlow(assistantMsgId, userInput, sessionId);
        }

        // Execute docs reading if present
        if (workflowSteps.some(s => s.type === 'docs')) {
          updateMessage(assistantMsgId, {
            content: '📚 **Reading documentation**\n\nExtracting deployment guidance from provider documentation...',
            isStreaming: true,
          });

          const token = localStorage.getItem('token') || '';
          const urls = userInput.match(/https?:\/\/[^\s)]+/gi) || [];
          const nonGithubUrls = urls
            .map((url) => url.replace(/[),.;]$/, ''))
            .filter((url) => !/github\.com/i.test(url));

          try {
            const docsResponse = await axios.post(`${API_BASE_URL}/agent/service-agents/execute`, {
              agentId: 'documentation-reader-agent',
              input: {
                documentationUrls: nonGithubUrls.length ? nonGithubUrls : [DEFAULT_GCP_DOCS_URL],
                projectContext: lastProjectContext,
              },
            }, {
              headers: { Authorization: `Bearer ${token}` },
            });

            const docsSummary = docsResponse.data?.summary || 'Documentation analyzed';
            updateMessage(assistantMsgId, {
              content: `📚 **Documentation analyzed**\n\n${docsSummary}`,
              isStreaming: true,
            });

            if (sessionId) {
              await appendMessageToSession(sessionId, 'assistant', `📚 **Documentation analyzed**\n\n${docsSummary}`, {
                type: 'info',
              });
            }
          } catch (docsError) {
            console.error('Docs reading failed:', docsError);
          }
        }

        // Execute deployment if present
        if (workflowSteps.some(s => s.type === 'deploy')) {
          const deployIntent = parseDeployIntent(userInput);
          if (deployIntent) {
            const missing = getMissingDeployRequirements(deployIntent);

            if (missing.length > 0) {
              const requirementPrompt = formatMissingRequirementsPrompt(missing, deployIntent);
              const pendingContext: PendingDeployContext = {
                intent: deployIntent,
                missing,
                createdAt: Date.now(),
              };
              setPendingDeploy(pendingContext);

              updateMessage(assistantMsgId, {
                content: requirementPrompt,
                isStreaming: false,
                metadata: { type: 'info' },
              });

              if (sessionId) {
                await appendMessageToSession(sessionId, 'assistant', requirementPrompt, { type: 'info' });
              }
            } else {
              await executeDeployWorkflow(assistantMsgId, deployIntent, sessionId);
            }
          }
        }
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        updateMessage(assistantMsgId, {
          content: `❌ **Multi-step workflow failed**\n\n${message}`,
          isStreaming: false,
          metadata: { type: 'error' },
        });
        if (sessionId) {
          await appendMessageToSession(sessionId, 'assistant', `❌ **Multi-step workflow failed**\n\n${message}`, {
            type: 'error',
          });
        }
      } finally {
        setIsTyping(false);
        setStreamingMessageId(null);
      }

      return;
    }

    // Single-step execution for backward compatibility
    if (isRepoDownloadBuildRequest(userInput)) {
      try {
        if (sessionId) {
          await appendMessageToSession(sessionId, 'user', userInput);
        }

        await runRepoBootstrapFlow(assistantMsgId, userInput, sessionId);
      } finally {
        setIsTyping(false);
        setStreamingMessageId(null);
      }

      return;
    }

    if (isArchitectureIacRequest(userInput)) {
      try {
        if (sessionId) {
          await appendMessageToSession(sessionId, 'user', userInput);
        }

        await runArchitectureIacFlow(assistantMsgId, userInput, sessionId);
      } finally {
        setIsTyping(false);
        setStreamingMessageId(null);
      }

      return;
    }

    const deployIntent = parseDeployIntent(userInput);
    const pendingDetails = pendingDeploy ? extractDeployDetails(userInput) : null;

    if (deployIntent || pendingDeploy) {
      const mergedIntent = deployIntent
        ? mergeDeployIntent(deployIntent, {})
        : pendingDeploy
        ? mergeDeployIntent(pendingDeploy.intent, pendingDetails || {})
        : null;

      if (mergedIntent) {
        setLastProjectContext((previous) => ({
          githubUrl: mergedIntent.githubUrl,
          branch: mergedIntent.branch || previous?.branch || 'main',
          deployTarget: mergedIntent.deployTarget,
          environment: mergedIntent.environment,
          projectName: previous?.projectName,
          architecture: previous?.architecture,
          summary: previous?.summary,
          updatedAt: Date.now(),
        }));

        if (sessionId) {
          await appendMessageToSession(sessionId, 'user', userInput);
        }

        const missing = getMissingDeployRequirements(mergedIntent);

        if (missing.length > 0) {
          setLiveAgentState({
            name: 'Intake Agent',
            phase: 'idle',
            source: 'workflow',
          });

          const pendingContext: PendingDeployContext = {
            intent: mergedIntent,
            missing,
            createdAt: Date.now(),
          };
          setPendingDeploy(pendingContext);

          const requirementPrompt = formatMissingRequirementsPrompt(missing, mergedIntent);

          if (sessionId) {
            await syncPipelineContext(sessionId, {
              currentStep: 'Waiting for deployment requirements',
              currentAgent: 'Intake Agent',
              pipelineStatus: 'paused',
              context: {
                missingRequirements: missing,
                deployTarget: mergedIntent.deployTarget,
                githubUrl: mergedIntent.githubUrl,
              },
              event: {
                stepName: 'Collect deployment requirements',
                status: 'info',
                agent: 'Intake Agent',
                message: `Waiting for: ${missing.join(', ')}`,
              },
            });
          }

          updateMessage(assistantMsgId, {
            content: requirementPrompt,
            isStreaming: false,
            metadata: { type: 'info' },
          });

          if (sessionId) {
            await appendMessageToSession(sessionId, 'assistant', requirementPrompt, { type: 'info' });
          }

          setIsTyping(false);
          setStreamingMessageId(null);
          return;
        }

        setPendingDeploy(null);

        try {
          abortControllerRef.current = new AbortController();
          const finalResult = await executeDeployWorkflow(assistantMsgId, mergedIntent, sessionId);
          setLastProjectContext({
            githubUrl: mergedIntent.githubUrl,
            branch: mergedIntent.branch || 'main',
            deployTarget: mergedIntent.deployTarget,
            environment: mergedIntent.environment,
            projectName: finalResult?.projectInfo?.name,
            architecture: finalResult?.architecture?.chosen,
            summary: finalResult?.summary,
            updatedAt: Date.now(),
          });
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : 'Unknown error';
          const failureMessage = `❌ **Failed to execute autonomous workflow**\n\n${message}`;
          updateMessage(assistantMsgId, {
            content: failureMessage,
            isStreaming: false,
            metadata: { type: 'error' },
          });
          if (sessionId) {
            await appendMessageToSession(sessionId, 'assistant', failureMessage, { type: 'error' });
          }
        }

        setIsTyping(false);
        setStreamingMessageId(null);
        return;
      }
    }

    const taskIdMatch = userInput.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
    const graphKeywords = /show|graph|visualiz|display|neo4j|dependency|dependencies/i;

    if (taskIdMatch && graphKeywords.test(userInput)) {
      const taskId = taskIdMatch[1];
      updateMessage(assistantMsgId, {
        content: `🔍 Querying Neo4j graph for task: \`${taskId}\`...\n\nFetching nodes and relationships from the knowledge graph...`,
        isStreaming: true,
      });

      try {
        const response = await axios.post(`${API_BASE_URL}/mcp/tools/execute`, {
          toolName: 'query_dependency_graph',
          args: { taskId, service: 'sample-service', sessionId: activeSessionId || undefined },
          sessionId: activeSessionId || undefined,
        });

        const graph = response.data.result || { nodes: [], edges: [] };
        updateMessage(assistantMsgId, {
          content: `✅ **Graph Retrieved Successfully**\n\nFound ${graph.nodes?.length ?? 0} nodes and ${graph.edges?.length ?? 0} relationships for task \`${taskId}\`.`,
          isStreaming: false,
          metadata: {
            type: 'graph',
            taskId,
            graph: { nodes: graph.nodes ?? [], edges: graph.edges ?? [], title: `Build Pipeline Graph - ${taskId.slice(0, 8)}`, description: 'Neo4j knowledge graph' },
          },
        });
      } catch (err) {
        updateMessage(assistantMsgId, {
          content: `❌ **Failed to query Neo4j graph**\n\nPlease ensure the MCP service is running.`,
          isStreaming: false,
          metadata: { type: 'error' },
        });
      }
      setIsTyping(false);
      setStreamingMessageId(null);
      return;
    }

    try {
      abortControllerRef.current = new AbortController();
      const projectContext = shouldInjectProjectContext(userInput)
        ? buildProjectContextPrompt()
        : undefined;

      setLiveAgentState({
        name: 'Conversation Agent',
        phase: 'running',
        source: 'chat',
      });

      const response = await fetch(`${API_BASE_URL}/agent/chat-stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token') || ''}` },
        body: JSON.stringify({ message: userInput, sessionId, projectContext }),
        signal: abortControllerRef.current.signal,
      });

      if (!response.ok || !response.body) {
        throw new Error(`HTTP ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let accumulatedContent = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const text = decoder.decode(value, { stream: true });
        const lines = text.split('\n');

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const payload = JSON.parse(line.slice(6));
            if (payload.error) {
              updateMessage(assistantMsgId, { content: `❌ ${payload.error}`, isStreaming: false });
              break;
            }
            if (payload.chunk) {
              accumulatedContent += payload.chunk;
              updateMessage(assistantMsgId, { content: accumulatedContent, isStreaming: true });
            }
            if (payload.agent_step) {
              const agentName = String(payload.agent_step);
              const status = String(payload.status || 'running').toLowerCase();
              setLiveAgentState({
                name: agentName,
                phase: status === 'running' ? 'running' : 'idle',
                source: 'chat',
                stepName: typeof payload.step_name === 'string' ? payload.step_name : undefined,
              });
            }
            if (payload.done) {
              updateMessage(assistantMsgId, { content: accumulatedContent, isStreaming: false });
              setLiveAgentState({
                name: 'Conversation Agent',
                phase: 'idle',
                source: 'chat',
              });
            }
          } catch { /* empty */ }
        }
      }

      if (!accumulatedContent) {
        const intentResponse = await axios.post(`${API_BASE_URL}/agent/parse-intent`, { message: userInput });
        const intent = intentResponse.data;
        if (intent.action === 'build') {
          handleBuildRequest(intent, assistantMsgId);
        } else {
          updateMessage(assistantMsgId, {
            content: `🤔 I'm not sure how to help with that. Try asking me to build a service, show a graph, or check system status.`,
            isStreaming: false,
          });
        }
      }
    } catch (error: any) {
      if (error.name !== 'AbortError') {
        updateMessage(assistantMsgId, {
          content: `❌ **Error**: ${error.message}\n\nPlease try again.`,
          isStreaming: false,
          metadata: { type: 'error' },
        });
      }
    } finally {
      setIsTyping(false);
      setStreamingMessageId(null);
      abortControllerRef.current = null;
      if (!pendingDeploy) {
        setLiveAgentState(null);
      }
    }
  };

  const handleBuildRequest = async (intent: { serviceName?: string; commitHash?: string; environment?: string; parameters?: Record<string, unknown>; action?: string }, messageId: string) => {
    if (!intent.serviceName || !intent.commitHash || !intent.environment) {
      updateMessage(messageId, {
        content: '❌ **Incomplete build request**\n\nI need more information:\n\n• **Service name**: Which service to build?\n• **Commit hash**: Which commit? (or "main")\n• **Environment**: development/staging/production\n\n**Example:** "Build sample-service with commit main for development"',
        isStreaming: false,
        metadata: { type: 'error' }
      });
      return;
    }

    const buildRequest: BuildRequest = {
      serviceName: intent.serviceName,
      commitHash: intent.commitHash,
      environment: intent.environment as 'development' | 'staging' | 'production',
      parameters: (intent.parameters || {}) as { [key: string]: string }
    };

    updateMessage(messageId, {
      content: `🤖 **AI Analysis Complete**\n\n📦 **Service:** ${intent.serviceName}\n🔖 **Commit:** ${intent.commitHash}\n🌍 **Environment:** ${intent.environment}\n\n⚡ **Triggering build...**`,
      isStreaming: true,
      metadata: {
        type: 'build_request'
      }
    });

    triggerBuild(buildRequest, {
      onSuccess: (response) => {
        if (response.status === 'queued') {
          if (onBuildTriggered) {
            onBuildTriggered(response.taskId);
          }
          
          updateMessage(messageId, {
            content: `✅ **Build queued successfully!**\n\n🆔 **Task ID:** \`${response.taskId}\`\n\n📊 **AI Analysis:**\n• **Priority:** ${response.analysis.priority}\n• **Est. Duration:** ${response.analysis.estimatedDuration}s\n• **Cache Hit:** ${response.analysis.cacheHit ? '✅ Yes' : '❌ No'}\n\n💡 **Insight:** ${response.analysis.reason}\n\n**Tip:** You can ask me to show the graph for this task:\n\`Show graph for task ${response.taskId}\``,
            isStreaming: false,
            metadata: {
              type: 'build_status',
              taskId: response.taskId,
              status: 'queued'
            }
          });
        } else {
          updateMessage(messageId, {
            content: `ℹ️ **Build Skipped**\n\n${response.analysis.reason}\n\n**Cache hit:** ${response.analysis.cacheHit ? '✅' : '❌'}`,
            isStreaming: false,
            metadata: { type: 'info' }
          });
        }
      },
      onError: (error) => {
        updateMessage(messageId, {
          content: `❌ **Build failed to trigger**\n\n${error.message}\n\nPlease check the service name and try again.`,
          isStreaming: false,
          metadata: { type: 'error' }
        });
      }
    });
  };

  const handleSend = async (messageContent?: string) => {
    const content = messageContent || inputValue;
    const trimmed = content.trim();
    if (!trimmed || isTyping || sendInProgressRef.current) return;

    const now = Date.now();
    const previous = lastSentRef.current;
    if (previous && previous.content === trimmed && now - previous.at < 1200) {
      return;
    }

    sendInProgressRef.current = true;
    lastSentRef.current = { content: trimmed, at: now };

    try {
      addMessage('user', trimmed);
      setInputValue('');

      // Process with AI
      await processAIMessage(trimmed);
    } finally {
      sendInProgressRef.current = false;
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const stopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    if (streamingMessageId) {
      updateMessage(streamingMessageId, { isStreaming: false });
      setStreamingMessageId(null);
    }
    setIsTyping(false);
    setLiveAgentState(null);
  };

  const quickActions = [
    { label: 'Build sample-service', command: 'Build sample-service for development' },
    { label: 'Show graph', command: 'Show me the graph for task 80c3c886-b759-4f73-8bbe-1639c0aff5a1' },
    { label: 'Check status', command: 'What is the current system status?' },
    { label: 'Show help', command: 'help' }
  ];

  const agentActivityDisplay = useMemo(() => {
    const names = new Set([...AGENT_RAIL_ORDER, ...agentActivity.map((item) => item.name)]);

    if (liveAgent?.name) {
      names.add(liveAgent.name);
    }

    const merged = Array.from(names).map((name) => {
      const existing = agentActivity.find((item) => item.name === name);
      if (liveAgent?.name === name && liveAgent.phase === 'running') {
        return {
          name,
          status: 'running' as const,
          stepName: liveAgent.stepName || existing?.stepName,
          updatedAt: existing?.updatedAt,
        };
      }

      return existing || {
        name,
        status: 'idle' as const,
      };
    });

    return merged.sort((a, b) => {
      const ai = AGENT_RAIL_ORDER.indexOf(a.name);
      const bi = AGENT_RAIL_ORDER.indexOf(b.name);
      const aw = ai === -1 ? 100 : ai;
      const bw = bi === -1 ? 100 : bi;
      return aw - bw;
    });
  }, [agentActivity, liveAgent]);

  return (
    <Card className="w-full h-full border-primary/15 bg-[radial-gradient(circle_at_top_right,rgba(16,185,129,0.12),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(59,130,246,0.15),transparent_52%)] shadow-xl">
      <CardHeader className="border-b border-border/60 pb-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <motion.div
              className="w-9 h-9 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 flex items-center justify-center"
              animate={{ scale: [1, 1.08, 1] }}
              transition={{ duration: 2.4, repeat: Infinity }}
            >
              <Sparkles className="w-5 h-5 text-white" />
            </motion.div>
            <div>
              <CardTitle className="text-base sm:text-lg">Conversational Pipeline Console</CardTitle>
              <CardDescription>
                Live multi-agent execution with persisted chat + pipeline memory
              </CardDescription>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-2">
            {pipelineContext?.pipelineStatus && (
              <Badge variant={pipelineContext.pipelineStatus === 'running' ? 'default' : 'secondary'}>
                {`Pipeline: ${pipelineContext.pipelineStatus}`}
              </Badge>
            )}
            {liveAgent && (
              <Badge variant={liveAgent.phase === 'running' ? 'default' : 'secondary'}>
                {`${liveAgent.name}${liveAgent.stepName ? ` - ${liveAgent.stepName}` : ''}`}
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0 h-full min-h-0 flex flex-col">
        <div className="h-full min-h-0 flex flex-col lg:flex-row flex-1">
          <section className="flex-1 min-h-0 flex flex-col">
            <div className="flex-1 min-h-0 overflow-hidden">
              <ScrollArea className="h-full px-4 sm:px-5">
                <div className="py-4 flex flex-col gap-3 min-h-full">
                  {messages.length === 0 ? (
                    <div className="w-full h-full flex flex-col items-center justify-center space-y-8 py-10">
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.8, delay: 0.2 }}
                        className="text-center space-y-3 max-w-xl"
                      >
                        <h2 className="text-2xl font-semibold bg-gradient-to-r from-emerald-400 to-sky-400 bg-clip-text text-transparent">
                          {getGreeting()}, {userName}
                        </h2>
                        <motion.p
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.8, delay: 0.35 }}
                          className="text-sm sm:text-base text-muted-foreground"
                        >
                          Describe your deployment goal and I will coordinate intake, build, test, docs analysis, and deploy agents live.
                        </motion.p>
                      </motion.div>
                    </div>
                  ) : (
                    <>
                      {activeSessionId && projectLock === null && !projectBootstrapInProgress && (
                        <motion.div
                          initial={{ opacity: 0, y: -10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.3 }}
                          className="mb-6"
                        >
                          <ProjectSelector
                            sessionId={activeSessionId}
                            onProjectSelected={() => {
                              toast({ title: 'Project locked to session' });
                            }}
                          />
                        </motion.div>
                      )}
                      <AnimatePresence mode="popLayout">
                        {messages.map((message) => (
                          <div key={message.id}>
                            <ChatMessage key={message.id} message={message} />
                            {streamingMessageId === message.id && agentActivity.length > 0 && (
                              <motion.div
                                initial={{ opacity: 0, y: -5 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.2 }}
                                className="mt-2 mb-4 pl-4"
                              >
                                <InlineAgentProgress
                                  steps={agentActivity}
                                  isStreaming={streamingMessageId !== null}
                                />
                              </motion.div>
                            )}
                          </div>
                        ))}
                      </AnimatePresence>
                      {!streamingMessageId && agentActivity.length > 0 && messages.length > 0 && (
                        <motion.div
                          initial={{ opacity: 0, y: -5 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.2 }}
                          className="mt-4 pl-4"
                        >
                          <InlineAgentProgress
                            steps={agentActivity.filter(s => s.status !== 'idle')}
                            isStreaming={false}
                          />
                        </motion.div>
                      )}
                    </>
                  )}

                  <AnimatePresence mode="popLayout">
                    {isTyping && messages.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="flex justify-start"
                      >
                        <div className="bg-muted rounded-lg px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="flex gap-1">
                              <motion.div
                                className="w-2 h-2 bg-primary rounded-full"
                                animate={{ scale: [1, 1.2, 1] }}
                                transition={{ duration: 0.6, repeat: Infinity, delay: 0 }}
                              />
                              <motion.div
                                className="w-2 h-2 bg-primary rounded-full"
                                animate={{ scale: [1, 1.2, 1] }}
                                transition={{ duration: 0.6, repeat: Infinity, delay: 0.2 }}
                              />
                              <motion.div
                                className="w-2 h-2 bg-primary rounded-full"
                                animate={{ scale: [1, 1.2, 1] }}
                                transition={{ duration: 0.6, repeat: Infinity, delay: 0.4 }}
                              />
                            </div>
                            <span className="text-xs text-muted-foreground">
                              {liveAgent?.phase === 'running'
                                ? `${liveAgent.name}${liveAgent.stepName ? ` - ${liveAgent.stepName}` : ''} in progress...`
                                : 'AI is thinking...'}
                            </span>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div ref={messagesEndRef} />
                </div>
              </ScrollArea>
            </div>

           <div className="border-t border-border/70 bg-background/85 backdrop-blur px-3 sm:px-4 py-3 space-y-3 flex-shrink-0">
              <div className="flex gap-2">
                <div className="flex-1 min-w-0">
                  <textarea
                    placeholder="Describe the repo and deployment target, and I will orchestrate the pipeline with live agent updates..."
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    disabled={isBuildPending || isTyping}
                    className="w-full h-auto min-h-[44px] mb-10 max-h-[180px] p-3 rounded-lg border border-input/80 bg-background text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-transparent disabled:opacity-60 disabled:cursor-not-allowed transition-all"
                  />
                </div>
                <div className="flex flex-col gap-2 flex-shrink-0">
                  {streamingMessageId && (
                    <Button
                      onClick={stopGeneration}
                      variant="outline"
                      size="icon"
                      disabled={!isTyping}
                      className="h-10"
                    >
                      <XCircle className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    onClick={() => handleSend()}
                    className="bg-gradient-to-r from-emerald-500 to-sky-500 h-10"
                    disabled={isBuildPending || isTyping || !inputValue.trim()}
                  >
                    {isBuildPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {quickActions.map((action, i) => (
                  <Badge
                    key={i}
                    variant="outline"
                    className="cursor-pointer hover:bg-accent/15 transition-colors"
                    onClick={() => !isBuildPending && !isTyping && handleSend(action.command)}
                  >
                    {action.label}
                  </Badge>
                ))}
              </div>
            </div>
          </section>

          {/* <aside className="w-full lg:w-72 xl:w-80 border-t lg:border-t-0 lg:border-l border-border/70 bg-background/55 min-h-[220px] lg:min-h-0 lg:h-full flex flex-col">
            <div className="px-4 py-3 border-b border-border/70">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Agent Activity Rail</p>
              <p className="text-sm font-semibold">Live orchestration</p>
            </div>

            <ScrollArea className="flex-1">
              <div className="p-3 space-y-2">
                {agentActivityDisplay.map((agent) => (
                  <motion.div
                    key={agent.name}
                    initial={{ opacity: 0, x: 8 }}
                    animate={{ opacity: 1, x: 0 }}
                    className={`rounded-lg border px-3 py-2 ${
                      agent.status === 'running'
                        ? 'border-emerald-400/40 bg-emerald-400/10'
                        : agent.status === 'failed'
                        ? 'border-destructive/40 bg-destructive/10'
                        : agent.status === 'completed'
                        ? 'border-sky-400/40 bg-sky-400/10'
                        : 'border-border/70 bg-muted/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium">{agent.name}</span>
                      <Badge variant={agent.status === 'running' ? 'default' : 'secondary'} className="text-[10px]">
                        {agent.status}
                      </Badge>
                    </div>
                    {agent.stepName && (
                      <p className="text-[11px] text-muted-foreground mt-1 truncate" title={agent.stepName}>
                        {agent.stepName}
                      </p>
                    )}
                  </motion.div>
                ))}
              </div>
            </ScrollArea>

            <div className="px-4 py-3 border-t border-border/70 text-xs text-muted-foreground space-y-1">
              <p>{`Current step: ${pipelineContext?.currentStep || liveAgent?.stepName || 'Waiting for input'}`}</p>
              <p>{`Current agent: ${pipelineContext?.currentAgent || liveAgent?.name || 'None'}`}</p>
              <p>{`Pipeline status: ${pipelineContext?.pipelineStatus || 'idle'}`}</p>
            </div>
          </aside> */}
        </div>
      </CardContent>
    </Card>
  );
};
