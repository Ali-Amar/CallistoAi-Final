/**
 * End-to-End Interactive Demo
 * Full application walkthrough from login to deployment with live system metrics.
 * Self-contained: sidebar navigation + animated page scenes.
 */

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, MessageSquare, Lock, Plug, Activity, Monitor, GitBranch,
  Mail, Eye, EyeOff, User, CheckCircle2, XCircle, Loader2, Sparkles,
  Send, Bot, ChevronRight, Network, Database, Key, Cloud, Terminal,
  FileText, Rocket, Zap, ArrowLeft, Play, Pause, RotateCcw, BookOpen,
  Settings, RefreshCw, Shield, Download, FolderGit2, Server, Cpu,
  MemoryStick, Globe, TrendingUp, AlertCircle, Github, Package,
  File, Folder, Plus, Search, ExternalLink, Code, ChevronDown,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';

// ─────────────── TYPES ───────────────
interface Scene {
  id: number;
  label: string;
  page: string;
  icon: React.ElementType;
  duration: number; // seconds
  color: string;
}

const SCENES: Scene[] = [
  { id: 1,  label: 'Login',          page: 'login',        icon: Lock,            duration: 5,  color: 'text-blue-400'   },
  { id: 2,  label: 'Dashboard',      page: 'dashboard',    icon: LayoutDashboard, duration: 5,  color: 'text-green-400'  },
  { id: 3,  label: 'Chat → Azure',   page: 'chat-azure',   icon: MessageSquare,   duration: 10, color: 'text-purple-400' },
  { id: 4,  label: 'Secrets',        page: 'secrets',      icon: Lock,            duration: 5,  color: 'text-yellow-400' },
  { id: 5,  label: 'Integrations',   page: 'integrations', icon: Plug,            duration: 6,  color: 'text-cyan-400'   },
  { id: 6,  label: 'Project Clone',  page: 'clone',        icon: FolderGit2,      duration: 6,  color: 'text-orange-400' },
  { id: 7,  label: 'Graph Store',    page: 'graphstore',   icon: Network,         duration: 7,  color: 'text-indigo-400' },
  { id: 8,  label: 'Chat → GCP',     page: 'chat-gcp',     icon: Cloud,           duration: 8,  color: 'text-sky-400'    },
  { id: 9,  label: 'Analysis + IaC', page: 'analysis',     icon: Cpu,             duration: 7,  color: 'text-pink-400'   },
  { id: 10, label: 'Build/Test/Deploy', page: 'pipeline',   icon: Rocket,         duration: 8,  color: 'text-red-400'    },
  { id: 11, label: 'Resources',      page: 'resources',    icon: Monitor,         duration: 6,  color: 'text-emerald-400'},
];

const NAV_ITEMS = [
  { title: 'Dashboard',    icon: LayoutDashboard, page: 'dashboard'    },
  { title: 'Chat',         icon: MessageSquare,   page: 'chat-azure'   },
  { title: 'Dependencies', icon: GitBranch,       page: 'graphstore'   },
  { title: 'Deployments',  icon: Activity,        page: 'pipeline'     },
  { title: 'Integrations', icon: Plug,            page: 'integrations' },
  { title: 'Resources',    icon: Monitor,         page: 'resources'    },
  { title: 'Secrets',      icon: Lock,            page: 'secrets'      },
  { title: 'MCP Toolkit',  icon: Zap,             page: 'analysis'     },
  { title: 'User Guide',   icon: BookOpen,        page: 'resources'    },
  { title: 'Settings',     icon: Settings,        page: 'resources'    },
];

// ─────────────── SCENE COMPONENTS ───────────────

// 1. LOGIN
const LoginScene = () => {
  const [step, setStep] = useState<'idle'|'typing-email'|'typing-pass'|'submitting'|'done'>('idle');
  const [email, setEmail] = useState('');
  const [pass, setPass]   = useState('');

  useEffect(() => {
    const target = { email: 'ibrahim@callistoai.dev', pass: '••••••••••' };
    const seq = async () => {
      await delay(800); setStep('typing-email');
      await typeText(target.email, setEmail, 60);
      await delay(400); setStep('typing-pass');
      await typeText(target.pass, setPass, 80);
      await delay(500); setStep('submitting');
      await delay(1500); setStep('done');
    };
    seq();
  }, []);

  return (
    <div className="min-h-full bg-background flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-accent/5" />
      <Card className="w-full max-w-md shadow-xl border-primary/20 z-10">
        <CardHeader className="text-center space-y-2 pb-4">
          <div className="flex justify-center mb-3">
            <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center">
              <Rocket className="h-8 w-8 text-white" />
            </div>
          </div>
          <CardTitle className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
            Callisto AI
          </CardTitle>
          <CardDescription>Conversational CI/CD Automation Platform</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Email</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input value={email} readOnly className="pl-10" placeholder="you@company.com" />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Password</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input value={pass} readOnly type="password" className="pl-10 pr-10" />
              <Eye className="absolute right-3 top-3 h-4 w-4 text-muted-foreground" />
            </div>
          </div>
          <Button className="w-full" disabled={step !== 'done' && step !== 'submitting'}>
            {step === 'submitting' ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Signing in...</> : step === 'done' ? <><CheckCircle2 className="h-4 w-4 mr-2" />Signed In!</> : 'Sign In'}
          </Button>
          {step === 'done' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Alert className="border-green-500/30 bg-green-500/10">
                <CheckCircle2 className="h-4 w-4 text-green-500" />
                <AlertTitle className="text-sm">Welcome back, Ibrahim!</AlertTitle>
                <AlertDescription className="text-xs">Redirecting to Dashboard...</AlertDescription>
              </Alert>
            </motion.div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

// 2. DASHBOARD
const DashboardScene = () => {
  const [visible, setVisible] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setVisible(v => Math.min(v + 1, 5)), 400);
    return () => clearInterval(t);
  }, []);

  const services = [
    { name: 'Kafka',   status: 'Connected', color: 'text-green-500', icon: Zap },
    { name: 'Redis',   status: 'Connected', color: 'text-green-500', icon: Database },
    { name: 'Neo4j',   status: 'Connected', color: 'text-green-500', icon: Network },
    { name: 'Jenkins', status: 'Online',    color: 'text-blue-500',  icon: Settings },
  ];

  const bars = [45, 67, 82, 55, 90, 73, 60];

  return (
    <div className="h-full overflow-auto bg-gradient-to-br from-background to-muted/20 p-6 space-y-5">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center justify-between mb-1">
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-primary to-purple-600 bg-clip-text text-transparent">CallistoAI Dashboard</h1>
            <p className="text-muted-foreground text-sm mt-1">AI-Powered CI/CD Orchestration Platform</p>
          </div>
          <div className="flex items-center gap-3">
            <Badge className="bg-green-600 text-white"><Activity className="h-3 w-3 mr-1" />All Systems Operational</Badge>
            <div className="flex items-center gap-2 bg-card border rounded-lg p-2 px-3">
              <div className="h-7 w-7 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-xs text-white font-bold">I</div>
              <div>
                <p className="text-xs font-medium">Ibrahim77890</p>
                <p className="text-xs text-muted-foreground">Admin</p>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      <div className="grid grid-cols-4 gap-4">
        {services.map((svc, i) => (
          <motion.div key={svc.name} initial={{ opacity: 0, y: 20 }} animate={{ opacity: visible > i ? 1 : 0, y: visible > i ? 0 : 20 }}>
            <Card className="border-border">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">{svc.name}</CardTitle>
                <svc.icon className={`h-4 w-4 ${svc.color}`} />
              </CardHeader>
              <CardContent>
                <div className={`text-xl font-bold ${svc.color}`}>{svc.status}</div>
                <p className="text-xs text-muted-foreground">Service Status</p>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Card className="col-span-2 border-border">
          <CardHeader className="pb-3"><CardTitle className="text-sm">Build Activity (Last 7 Days)</CardTitle></CardHeader>
          <CardContent>
            <div className="flex items-end gap-2 h-24">
              {bars.map((h, i) => (
                <motion.div key={i} className="flex-1 bg-primary/80 rounded-t" style={{ height: `${(h / 100) * 96}px` }} initial={{ scaleY: 0 }} animate={{ scaleY: visible > 4 ? 1 : 0 }} transition={{ delay: i * 0.07, type: 'spring' }} />
              ))}
            </div>
            <div className="flex justify-between text-xs text-muted-foreground mt-2">
              {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => <span key={d}>{d}</span>)}
            </div>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardHeader className="pb-3"><CardTitle className="text-sm">Quick Stats</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {[{l:'Total Builds', v:'1,247',c:'text-blue-400'},{l:'Success Rate',v:'96.2%',c:'text-green-400'},{l:'Avg Duration',v:'4m 32s',c:'text-purple-400'}].map(s => (
              <div key={s.l} className="flex justify-between items-center">
                <span className="text-xs text-muted-foreground">{s.l}</span>
                <span className={`text-sm font-bold ${s.c}`}>{s.v}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: visible > 4 ? 1 : 0 }}>
        <Alert className="border-blue-500/30 bg-blue-500/10">
          <MessageSquare className="h-4 w-4 text-blue-400" />
          <AlertTitle className="text-sm">Ready to collaborate</AlertTitle>
          <AlertDescription className="text-xs">Navigate to <strong>Chat</strong> to start an AI-assisted workflow.</AlertDescription>
        </Alert>
      </motion.div>
    </div>
  );
};

// 3. CHAT – Azure Repos
const ChatAzureScene = () => {
  type Msg = { role: 'user'|'assistant'; content: string; streaming?: boolean };
  const [messages, setMessages] = useState<Msg[]>([]);
  const [phase, setPhase] = useState(0);

  const conversation = useMemo(() => [
    { role: 'user' as const, content: 'I want to download my project from Azure DevOps:\nhttps://dev.azure.com/callistoai/backend/_git/api-service', delay: 1200 },
    { role: 'assistant' as const, content: '🔍 Searching Azure DevOps Repos API documentation via Tavily...\n\nFound: Personal Access Token (PAT) required for Azure DevOps Git clone.\nScopes needed: Code (Read), Build (Read)\n\nI\'ll create an Azure DevOps integration. Please add your PAT to Secrets Manager first.', delay: 2500 },
    { role: 'user' as const, content: 'I\'ve added AZURE_PAT to Secrets Manager.', delay: 1000 },
    { role: 'assistant' as const, content: '✅ Credential retrieved from Secrets Manager.\n✅ Azure DevOps integration established.\n✅ Cloning: api-service → /downloaded-projects/api-service-a3f8\n\nProject downloaded successfully! Running code graph scan...', delay: 2000 },
  ], []);

  useEffect(() => {
    if (phase >= conversation.length) return;
    const curr = conversation[phase];
    const t = setTimeout(async () => {
      if (curr.role === 'user') {
        setMessages(p => [...p, { role: 'user', content: curr.content }]);
        setPhase(ph => ph + 1);
      } else {
        setMessages(p => [...p, { role: 'assistant', content: '', streaming: true }]);
        await typeText(curr.content, (v) => {
          setMessages(p => p.map((m, i) => i === p.length - 1 ? { ...m, content: v } : m));
        }, 18);
        setMessages(p => p.map((m, i) => i === p.length - 1 ? { ...m, streaming: false } : m));
        setPhase(ph => ph + 1);
      }
    }, curr.delay);
    return () => clearTimeout(t);
  }, [phase, conversation]);

  return (
    <div className="h-full bg-background flex flex-col">
      <div className="border-b px-4 py-3 flex items-center justify-between bg-card">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-primary/20 flex items-center justify-center"><MessageSquare className="h-4 w-4 text-primary" /></div>
          <div><div className="text-sm font-semibold">AI Chat</div><div className="text-xs text-muted-foreground">Project: api-service • Session Active</div></div>
        </div>
        <div className="flex gap-2">
          <Badge variant="outline" className="text-xs"><Zap className="h-3 w-3 mr-1" />SSE Streaming</Badge>
          <Badge variant="outline" className="text-xs"><Database className="h-3 w-3 mr-1" />Neo4j Context</Badge>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <ScrollArea className="flex-1 p-4">
          <div className="max-w-2xl mx-auto space-y-4">
            <AnimatePresence>
              {messages.map((msg, i) => (
                <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={msg.role === 'user' ? 'flex justify-end' : 'flex gap-3'}>
                  {msg.role === 'assistant' && (
                    <div className="h-8 w-8 rounded-full bg-gradient-to-br from-primary to-purple-600 flex items-center justify-center flex-shrink-0">
                      <Sparkles className="h-4 w-4 text-white" />
                    </div>
                  )}
                  <div className={`max-w-[85%] rounded-lg px-4 py-3 ${msg.role === 'user' ? 'bg-primary/10 border border-primary/20' : 'bg-card border border-border'}`}>
                    <pre className="text-sm text-foreground whitespace-pre-wrap font-sans">{msg.content}
                      {msg.streaming && <motion.span animate={{ opacity: [1,0,1] }} transition={{ duration: 0.8, repeat: Infinity }} className="inline-block ml-1 w-1 h-4 bg-primary rounded align-middle" />}
                    </pre>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </ScrollArea>

        <div className="w-64 border-l p-4 space-y-3 bg-card/50">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Tavily Search</div>
          <AnimatePresence>
            {phase >= 1 && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <Card className="border-blue-500/30 bg-blue-500/10">
                  <CardContent className="p-3 space-y-2">
                    <div className="flex items-center gap-2 text-xs text-blue-400"><Search className="h-3 w-3" /><span className="font-medium">Azure DevOps Docs</span></div>
                    <div className="text-xs text-muted-foreground">learn.microsoft.com/azure/devops/repos/git...</div>
                    <Badge variant="secondary" className="text-[10px]">PAT Auth Required</Badge>
                  </CardContent>
                </Card>
              </motion.div>
            )}
            {phase >= 2 && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <Card className="border-green-500/30 bg-green-500/10">
                  <CardContent className="p-3 space-y-1">
                    <div className="flex items-center gap-2 text-xs text-green-400"><CheckCircle2 className="h-3 w-3" /><span>Azure Integration</span></div>
                    <div className="text-xs text-muted-foreground">Credentials loaded from Secrets</div>
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="border-t p-3 bg-card">
        <div className="max-w-2xl mx-auto flex gap-2">
          <Input placeholder="Ask about your Azure project..." className="flex-1" disabled />
          <Button size="sm"><Send className="h-4 w-4" /></Button>
        </div>
      </div>
    </div>
  );
};

// 4. SECRETS
const SecretsScene = () => {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timers = [
      setTimeout(() => setStep(1), 800),
      setTimeout(() => setStep(2), 2500),
      setTimeout(() => setStep(3), 4000),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  const secrets = [
    { key: 'AZURE_PAT',    val: 'eyJ0eXAiOiJKV1Qi...', status: step >= 2 ? 'active' : 'adding' },
    { key: 'GCP_SA_KEY',   val: '••••••••••••',           status: 'active' },
    { key: 'GITHUB_TOKEN', val: 'ghp_••••••••••',         status: 'active' },
  ];

  return (
    <div className="h-full overflow-auto bg-gradient-to-br from-background to-muted/20 p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-primary/10 rounded-lg"><Lock className="h-8 w-8 text-primary" /></div>
          <div>
            <h1 className="text-3xl font-bold">Secrets Manager</h1>
            <p className="text-muted-foreground text-sm">Securely store credentials for integrations</p>
          </div>
        </div>
        <Button size="sm" variant="outline"><Shield className="h-4 w-4 mr-2" />Security Settings</Button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {[{l:'Local Secrets',v: step >= 2 ? 3 : 2},{l:'Active Integrations',v: step >= 3 ? 2 : 1},{l:'Last Updated',v:'Just now'}].map(s => (
          <Card key={s.l} className="border-border">
            <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">{s.l}</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-bold">{s.v}</div></CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-border">
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <CardTitle className="text-base">Stored Credentials</CardTitle>
          <Button size="sm" variant="outline"><Plus className="h-3 w-3 mr-1" />Add Secret</Button>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <AnimatePresence>
              {secrets.map((s, i) => (
                <motion.div key={s.key} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.2 }}>
                  <div className={`flex items-center justify-between p-3 rounded-lg border ${s.status === 'adding' ? 'border-yellow-500/30 bg-yellow-500/10 animate-pulse' : 'border-green-500/30 bg-green-500/10'}`}>
                    <div className="flex items-center gap-3">
                      <Key className={`h-4 w-4 ${s.status === 'active' ? 'text-green-400' : 'text-yellow-400'}`} />
                      <div>
                        <div className="text-sm font-mono font-medium">{s.key}</div>
                        <div className="text-xs text-muted-foreground font-mono">{s.val.slice(0, 20)}...</div>
                      </div>
                    </div>
                    <Badge variant={s.status === 'active' ? 'default' : 'secondary'} className="text-xs">
                      {s.status === 'active' ? <><CheckCircle2 className="h-3 w-3 mr-1" />Active</> : <><Loader2 className="h-3 w-3 mr-1 animate-spin" />Adding</>}
                    </Badge>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </CardContent>
      </Card>

      {step >= 2 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Alert className="border-green-500/30 bg-green-500/10">
            <CheckCircle2 className="h-4 w-4 text-green-500" />
            <AlertTitle className="text-sm">AZURE_PAT stored successfully</AlertTitle>
            <AlertDescription className="text-xs">Credential encrypted and ready for Azure DevOps integration.</AlertDescription>
          </Alert>
        </motion.div>
      )}
    </div>
  );
};

// 5. INTEGRATIONS
const IntegrationsScene = () => {
  const [step, setStep] = useState(0);
  useEffect(() => {
    [800,2200,3800,5200].forEach((t, i) => {
      setTimeout(() => setStep(i + 1), t);
    });
  }, []);

  const providers = [
    { name: 'Azure DevOps', type: 'Source Control', status: step >= 4 ? 'active' : step >= 2 ? 'connecting' : 'new', icon: '🔵', color: 'blue' },
    { name: 'Google Cloud', type: 'Cloud Platform', status: 'active', icon: '🔴', color: 'red' },
    { name: 'Jenkins',      type: 'CI/CD',          status: 'active', icon: '🟡', color: 'yellow' },
  ];

  return (
    <div className="h-full overflow-auto bg-gradient-to-br from-background to-muted/20 p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-primary to-purple-600 bg-clip-text text-transparent">Integrations</h1>
          <p className="text-muted-foreground text-sm mt-1">Connect cloud providers via documentation URLs</p>
        </div>
        <Button size="sm"><Plus className="h-4 w-4 mr-2" />New Integration</Button>
      </div>

      {step >= 1 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="border-blue-500/30 bg-blue-500/10">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Globe className="h-4 w-4 text-blue-400" />
                Creating Azure DevOps Integration
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs">Documentation URL</Label>
                <Input value="https://learn.microsoft.com/azure/devops/repos/git/auth-overview" readOnly className="text-xs font-mono" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  {step < 3 ? <Loader2 className="h-3 w-3 animate-spin text-blue-400" /> : <CheckCircle2 className="h-3 w-3 text-green-400" />}
                  <span>{step < 2 ? 'Searching docs with Tavily...' : step < 3 ? 'Extracting API credentials...' : 'Integration configured!'}</span>
                </div>
                {step >= 2 && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-muted rounded p-2 text-xs font-mono space-y-1">
                    <div>authMethod: PersonalAccessToken</div>
                    <div>apiEndpoint: dev.azure.com/{`{org}`}</div>
                    <div>scopes: [Code.Read, Build.Read]</div>
                  </motion.div>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      <div className="space-y-3">
        {providers.map((p, i) => (
          <motion.div key={p.name} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.15 }}>
            <Card className={`border ${p.status === 'active' ? 'border-green-500/30 bg-green-500/5' : p.status === 'connecting' ? 'border-yellow-500/30 bg-yellow-500/5 animate-pulse' : 'border-border'}`}>
              <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="text-2xl">{p.icon}</div>
                  <div>
                    <div className="text-sm font-semibold">{p.name}</div>
                    <div className="text-xs text-muted-foreground">{p.type}</div>
                  </div>
                </div>
                <Badge variant="outline" className={p.status === 'active' ? 'text-green-400 border-green-500/30' : p.status === 'connecting' ? 'text-yellow-400 border-yellow-500/30' : 'text-muted-foreground'}>
                  {p.status === 'active' ? <><CheckCircle2 className="h-3 w-3 mr-1" />Connected</> : p.status === 'connecting' ? <><Loader2 className="h-3 w-3 mr-1 animate-spin" />Connecting...</> : 'New'}
                </Badge>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

// 6. PROJECT CLONE + FILE TREE
const CloneScene = () => {
  const [step, setStep] = useState(0);
  const [expandedFolders, setExpandedFolders] = useState(new Set(['src']));

  useEffect(() => {
    [600,1800,3200,4500].forEach((t, i) => setTimeout(() => setStep(i + 1), t));
  }, []);

  const fileTree = [
    { name: 'src', type: 'folder', children: [
      { name: 'index.ts', type: 'file' }, { name: 'auth.service.ts', type: 'file' },
      { name: 'database.service.ts', type: 'file' }, { name: 'routes.ts', type: 'file' },
    ]},
    { name: 'tests', type: 'folder', children: [{ name: 'auth.test.ts', type: 'file' }] },
    { name: 'Dockerfile', type: 'file' }, { name: 'package.json', type: 'file' },
    { name: 'tsconfig.json', type: 'file' }, { name: 'README.md', type: 'file' },
  ];

  const toggleFolder = (name: string) => {
    setExpandedFolders(p => {
      const s = new Set(p);
      if (s.has(name)) {
        s.delete(name);
      } else {
        s.add(name);
      }
      return s;
    });
  };

  const renderTree = (nodes: typeof fileTree, depth = 0): React.ReactNode => nodes.map((n) => (
    <div key={n.name} style={{ paddingLeft: `${depth * 14}px` }}>
      <div className="flex items-center gap-2 py-1 px-2 hover:bg-accent rounded text-xs cursor-pointer" onClick={() => { if (n.type === 'folder') toggleFolder(n.name); }}>
        {n.type === 'folder' ? (expandedFolders.has(n.name) ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />) : <div className="w-3" />}
        {n.type === 'folder' ? <Folder className="h-3 w-3 text-blue-400" /> : <File className="h-3 w-3 text-slate-400" />}
        <span className="font-mono">{n.name}</span>
      </div>
      {n.type === 'folder' && expandedFolders.has(n.name) && n.children && renderTree(n.children as typeof fileTree, depth + 1)}
    </div>
  ));

  return (
    <div className="h-full overflow-auto bg-gradient-to-br from-background to-muted/20 p-6 space-y-4">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-primary/10 rounded-lg"><FolderGit2 className="h-6 w-6 text-primary" /></div>
        <div>
          <h2 className="text-xl font-bold">Project Download</h2>
          <p className="text-sm text-muted-foreground">Smart clone with LLM credential inference</p>
        </div>
      </div>

      <div className="space-y-3">
        {[
          { label: 'URL Analysis', desc: 'LLM detected: Azure DevOps platform', done: step >= 1 },
          { label: 'Credential Lookup', desc: 'AZURE_PAT retrieved from Secrets Manager', done: step >= 2 },
          { label: 'Repository Clone', desc: 'Receiving objects: 452 files • 3.2 MB', done: step >= 3 },
          { label: 'Code Graph Scan', desc: 'BFS traversal → Neo4j persistence', done: step >= 4 },
        ].map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.15 }}>
            <div className={`flex items-center gap-3 p-3 rounded-lg border ${s.done ? 'border-green-500/30 bg-green-500/10' : 'border-border bg-card'}`}>
              {s.done ? <CheckCircle2 className="h-5 w-5 text-green-500 flex-shrink-0" /> : <div className="h-5 w-5 rounded-full border-2 border-muted flex-shrink-0" />}
              <div>
                <div className="text-sm font-medium">{s.label}</div>
                <div className="text-xs text-muted-foreground">{s.desc}</div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {step >= 3 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="border-border">
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-sm flex items-center gap-2"><Folder className="h-4 w-4 text-blue-400" />api-service</CardTitle>
              <Badge variant="outline" className="text-xs">TypeScript • 452 files</Badge>
            </CardHeader>
            <CardContent className="font-mono text-sm">{renderTree(fileTree)}</CardContent>
          </Card>
        </motion.div>
      )}
    </div>
  );
};

// 7. GRAPH STORE
const GraphStoreScene = () => {
  const [phase, setPhase] = useState<'building'|'chat-graph'|'complete'>('building');
  const [nodes, setNodes] = useState(0);
  const [edges, setEdges] = useState(0);

  useEffect(() => {
    const t1 = setInterval(() => {
      setNodes(n => { if (n >= 8) { clearInterval(t1); return n; } return n + 1; });
      setEdges(e => { if (e >= 11) return e; return e + 1; });
    }, 350);
    const t2 = setTimeout(() => setPhase('chat-graph'), 3500);
    const t3 = setTimeout(() => setPhase('complete'), 5500);
    return () => { clearInterval(t1); clearTimeout(t2); clearTimeout(t3); };
  }, []);

  const projectNodes = [
    { id:'index',    x:50, y:15, label:'index.ts',           color:'#3b82f6' },
    { id:'auth',     x:20, y:40, label:'auth.service.ts',    color:'#8b5cf6' },
    { id:'database', x:50, y:60, label:'database.service.ts',color:'#10b981' },
    { id:'routes',   x:80, y:40, label:'routes.ts',          color:'#f59e0b' },
    { id:'logger',   x:80, y:70, label:'logger.ts',          color:'#6b7280' },
  ];
  const projectEdges = [
    {f:'index',t:'auth'},{f:'index',t:'routes'},{f:'routes',t:'database'},{f:'auth',t:'database'},{f:'database',t:'logger'},
  ];

  const chatNodes = [
    { id:'session', x:50, y:15, label:'Session', color:'#ec4899' },
    { id:'msg1',    x:25, y:45, label:'Query: Azure', color:'#8b5cf6' },
    { id:'msg2',    x:50, y:70, label:'Response: Clone', color:'#3b82f6' },
    { id:'project', x:75, y:45, label:'api-service', color:'#10b981' },
  ];
  const chatEdges = [
    {f:'session',t:'msg1'},{f:'msg1',t:'msg2'},{f:'msg2',t:'project'},
  ];

  const renderGraph = (ns: typeof projectNodes, es: typeof projectEdges, rev: number) => (
    <div className="relative w-full h-[220px]">
      <svg className="absolute inset-0 w-full h-full">
        {es.slice(0, Math.max(0, rev - ns.length)).map((e, i) => {
          const fn = ns.find(n => n.id === e.f);
          const tn = ns.find(n => n.id === e.t);
          if (!fn || !tn) return null;
          return <motion.line key={i} x1={`${fn.x}%`} y1={`${fn.y + 5}%`} x2={`${tn.x}%`} y2={`${tn.y + 5}%`} stroke="#3b82f6" strokeWidth="1.5" strokeOpacity="0.6" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} />;
        })}
      </svg>
      {ns.slice(0, rev).map((n, i) => (
        <motion.div key={n.id} className="absolute" style={{ left: `${n.x}%`, top: `${n.y}%`, transform: 'translate(-50%,-50%)' }} initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: i * 0.1 }}>
          <div className="px-2 py-1 rounded-lg border-2 text-[10px] font-mono whitespace-nowrap" style={{ borderColor: n.color, backgroundColor: n.color + '22', color: n.color }}>
            {n.label}
          </div>
        </motion.div>
      ))}
    </div>
  );

  return (
    <div className="h-full overflow-auto bg-gradient-to-br from-background via-indigo-950/10 to-background p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-500/20 rounded-lg"><Network className="h-6 w-6 text-indigo-400" /></div>
          <div><h2 className="text-xl font-bold">Graph Store</h2><p className="text-sm text-muted-foreground">Neo4j — Project + Chat graphs synchronized</p></div>
        </div>
        <div className="flex gap-3">
          <Badge variant="outline" className="text-blue-400"><Database className="h-3 w-3 mr-1" />{nodes} Nodes</Badge>
          <Badge variant="outline" className="text-cyan-400">{edges} Edges</Badge>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Card className="border-blue-500/30 bg-blue-500/5">
          <CardHeader className="pb-3"><CardTitle className="text-sm flex items-center gap-2"><Network className="h-4 w-4 text-blue-400" />Project Dependency Graph</CardTitle></CardHeader>
          <CardContent>{renderGraph(projectNodes, projectEdges, Math.min(nodes, projectNodes.length))}</CardContent>
          <div className="px-4 pb-3">
            <div className="text-xs text-muted-foreground">DEPENDS_ON relationships • Kahn topological sort</div>
          </div>
        </Card>

        <Card className={`border-pink-500/30 ${phase !== 'building' ? 'bg-pink-500/5' : 'bg-card/50 opacity-40'}`}>
          <CardHeader className="pb-3"><CardTitle className="text-sm flex items-center gap-2"><MessageSquare className="h-4 w-4 text-pink-400" />Chat Session Graph</CardTitle></CardHeader>
          <CardContent>
            {phase !== 'building' ? renderGraph(chatNodes, chatEdges, chatNodes.length + chatEdges.length) : (
              <div className="flex items-center justify-center h-[220px] text-muted-foreground text-xs">Building project graph first...</div>
            )}
          </CardContent>
          <div className="px-4 pb-3"><div className="text-xs text-muted-foreground">Session → Messages → Project relationships</div></div>
        </Card>
      </div>

      {phase === 'complete' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <Alert className="border-green-500/30 bg-green-500/10">
            <Database className="h-4 w-4 text-green-500" /><AlertTitle className="text-sm">Both graphs synchronized in Neo4j</AlertTitle>
            <AlertDescription className="text-xs">Project dependency graph + Chat session graph persisted. Cypher queries ready.</AlertDescription>
          </Alert>
        </motion.div>
      )}
    </div>
  );
};

// 8. CHAT – GCP Deploy
const ChatGCPScene = () => {
  type Msg = { role: 'user'|'assistant'; content: string; streaming?: boolean };
  const [messages, setMessages] = useState<Msg[]>([]);
  const [phase, setPhase] = useState(0);

  const conversation = useMemo(() => [
    { role: 'user' as const, content: 'Deploy api-service to GCP Kubernetes Engine.\nCommit name: v1.0.0-release\nPlatform: https://cloud.google.com/kubernetes-engine', delay: 1200 },
    { role: 'assistant' as const, content: '🔍 Searching GCP Kubernetes Engine documentation via Tavily...\n\nFound: GKE requires Service Account JSON key + project ID\nDeployment method: kubectl + Helm chart\n\nChecking GCP integration status...', delay: 2200 },
    { role: 'assistant' as const, content: '✅ GCP Service Account found in Secrets Manager\n✅ GCP integration established\n✅ gcloud CLI configured with project: callisto-prod\n✅ kubectl context set to: gke_callisto-prod_us-central1\n\nReady to deploy! Running project analysis first...', delay: 2500 },
    { role: 'user' as const, content: 'Run a Node.js unit test suite with jest configuration.', delay: 800 },
    { role: 'assistant' as const, content: '✅ Test type registered: jest (TypeScript)\nTest agent will execute: npx jest --coverage --ci\nArtifacts stored to: /test-reports/', delay: 1500 },
  ], []);

  useEffect(() => {
    if (phase >= conversation.length) return;
    const curr = conversation[phase];
    const t = setTimeout(async () => {
      if (curr.role === 'user') {
        setMessages(p => [...p, { role: 'user', content: curr.content }]);
        setPhase(ph => ph + 1);
      } else {
        setMessages(p => [...p, { role: 'assistant', content: '', streaming: true }]);
        await typeText(curr.content, (v) => setMessages(p => p.map((m, i) => i === p.length - 1 ? { ...m, content: v } : m)), 20);
        setMessages(p => p.map((m, i) => i === p.length - 1 ? { ...m, streaming: false } : m));
        setPhase(ph => ph + 1);
      }
    }, curr.delay);
    return () => clearTimeout(t);
  }, [phase, conversation]);

  return (
    <div className="h-full bg-background flex flex-col">
      <div className="border-b px-4 py-3 flex items-center justify-between bg-card">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-sky-500/20 flex items-center justify-center"><MessageSquare className="h-4 w-4 text-sky-400" /></div>
          <div><div className="text-sm font-semibold">AI Chat</div><div className="text-xs text-muted-foreground">Project: api-service • GCP Deployment Mode</div></div>
        </div>
        <div className="flex gap-2">
          <Badge variant="outline" className="text-sky-400 border-sky-500/30"><Cloud className="h-3 w-3 mr-1" />GCP Active</Badge>
          <Badge variant="outline" className="text-green-400 border-green-500/30"><Terminal className="h-3 w-3 mr-1" />CLI Ready</Badge>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <ScrollArea className="flex-1 p-4">
          <div className="max-w-2xl mx-auto space-y-4">
            <AnimatePresence>
              {messages.map((msg, i) => (
                <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={msg.role === 'user' ? 'flex justify-end' : 'flex gap-3'}>
                  {msg.role === 'assistant' && <div className="h-8 w-8 rounded-full bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center flex-shrink-0"><Sparkles className="h-4 w-4 text-white" /></div>}
                  <div className={`max-w-[85%] rounded-lg px-4 py-3 ${msg.role === 'user' ? 'bg-primary/10 border border-primary/20' : 'bg-card border border-border'}`}>
                    <pre className="text-sm text-foreground whitespace-pre-wrap font-sans">{msg.content}
                      {msg.streaming && <motion.span animate={{ opacity: [1,0,1] }} transition={{ duration: 0.8, repeat: Infinity }} className="inline-block ml-1 w-1 h-4 bg-primary rounded align-middle" />}
                    </pre>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </ScrollArea>

        <div className="w-60 border-l p-4 space-y-3 bg-card/50">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">GCP CLI Terminal</div>
          <div className="bg-black rounded-lg p-3 font-mono text-xs space-y-1">
            <div className="text-green-400">$ gcloud auth activate-service-account</div>
            {phase >= 2 && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-white">Activated service account: callisto@...</motion.div>}
            {phase >= 2 && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-green-400 mt-1">$ kubectl get nodes</motion.div>}
            {phase >= 3 && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-white">NAME: gke-node-1 READY</motion.div>}
          </div>
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mt-2">Tavily Search</div>
          {phase >= 1 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Card className="border-sky-500/30 bg-sky-500/10"><CardContent className="p-2 text-xs text-sky-400"><Globe className="h-3 w-3 inline mr-1" />cloud.google.com/kubernetes-engine/docs</CardContent></Card>
            </motion.div>
          )}
        </div>
      </div>

      <div className="border-t p-3 bg-card">
        <div className="max-w-2xl mx-auto flex gap-2">
          <Input placeholder="Describe your deployment requirements..." className="flex-1" disabled />
          <Button size="sm"><Send className="h-4 w-4" /></Button>
        </div>
      </div>
    </div>
  );
};

// 9. ANALYSIS + IaC
const AnalysisScene = () => {
  const [step, setStep] = useState(0);
  useEffect(() => {
    [800,2000,3200,4400,5500].forEach((t, i) => setTimeout(() => setStep(i + 1), t));
  }, []);

  const iacFiles = [
    { name: 'Dockerfile',          content: 'FROM node:18-alpine\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci\nCOPY . .\nRUN npm run build\nEXPOSE 3000\nCMD ["node","dist/index.js"]' },
    { name: 'k8s/deployment.yaml', content: 'apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: api-service\nspec:\n  replicas: 3\n  selector:\n    matchLabels:\n      app: api-service' },
    { name: 'helm/values.yaml',    content: 'image:\n  repository: gcr.io/callisto-prod/api-service\n  tag: v1.0.0-release\nservice:\n  type: LoadBalancer\n  port: 80' },
  ];

  return (
    <div className="h-full overflow-auto bg-gradient-to-br from-background via-pink-950/10 to-background p-6 space-y-4">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-pink-500/20 rounded-lg"><Cpu className="h-6 w-6 text-pink-400" /></div>
        <div><h2 className="text-xl font-bold">Project Analysis & IaC Generation</h2><p className="text-sm text-muted-foreground">Language detection → Architecture → Infrastructure as Code</p></div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-3">
          {[
            { label: 'Language Detection',      desc: 'TypeScript (52%) • Node.js 18',           done: step >= 1, color: 'blue'   },
            { label: 'Architecture Detection',  desc: 'Microservices pattern (42 pts)',           done: step >= 2, color: 'cyan'   },
            { label: 'IaC Template Generation', desc: 'Dockerfile + K8s + Helm generated',        done: step >= 3, color: 'purple' },
            { label: 'Graph Store Update',      desc: 'IaC nodes added to Neo4j project graph',  done: step >= 4, color: 'green'  },
            { label: 'Chat Graph Sync',         desc: 'Deployment intent persisted in chat graph',done: step >= 5, color: 'pink'   },
          ].map((s, i) => (
            <motion.div key={s.label} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.1 }}>
              <div className={`flex items-center gap-3 p-3 rounded-lg border ${s.done ? `border-${s.color}-500/30 bg-${s.color}-500/10` : 'border-border bg-card'}`}>
                {s.done ? <CheckCircle2 className={`h-5 w-5 text-${s.color}-500 flex-shrink-0`} /> : step === i ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground flex-shrink-0" /> : <div className="h-5 w-5 rounded-full border-2 border-muted flex-shrink-0" />}
                <div><div className="text-sm font-medium">{s.label}</div><div className="text-xs text-muted-foreground">{s.desc}</div></div>
              </div>
            </motion.div>
          ))}
        </div>

        <div className="space-y-3">
          {step >= 3 && iacFiles.map((f, i) => (
            <motion.div key={f.name} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.2 }}>
              <Card className="border-border">
                <CardHeader className="pb-2"><CardTitle className="text-xs font-mono flex items-center gap-2"><FileText className="h-3 w-3 text-primary" />{f.name}</CardTitle></CardHeader>
                <CardContent><pre className="text-[10px] font-mono text-muted-foreground overflow-hidden max-h-24">{f.content}</pre></CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
};

// 10. PIPELINE – Build / Test / Deploy
const PipelineScene = () => {
  const [agentPhase, setAgentPhase] = useState<Record<string,string>>({ build: 'pending', test: 'pending', deploy: 'pending' });
  const [logs, setLogs] = useState<Array<{tag: string; msg: string; color: string}>>([]);

  useEffect(() => {
    const seq = [
      { delay: 600,  fn: () => { setAgentPhase(p => ({ ...p, build: 'running' })); addLog('BUILD', 'Pulling source from git: api-service@v1.0.0-release', 'text-blue-400'); }},
      { delay: 1200, fn: () => addLog('BUILD', 'npm ci — installing dependencies...', 'text-blue-400') },
      { delay: 1900, fn: () => addLog('BUILD', 'tsc — compiling TypeScript (0 errors)', 'text-blue-400') },
      { delay: 2500, fn: () => { setAgentPhase(p => ({ ...p, build: 'success', test: 'running' })); addLog('BUILD', '✓ Build artifact: dist/ (4.2 MB)', 'text-green-400'); addLog('TEST', 'Starting jest test suite...', 'text-yellow-400'); }},
      { delay: 3200, fn: () => addLog('TEST', 'Running 48 unit tests...', 'text-yellow-400') },
      { delay: 3900, fn: () => { setAgentPhase(p => ({ ...p, test: 'success', deploy: 'running' })); addLog('TEST', '✓ 48/48 tests passed • Coverage: 87%', 'text-green-400'); addLog('DEPLOY', 'Building Docker image...', 'text-purple-400'); }},
      { delay: 4600, fn: () => addLog('DEPLOY', 'Pushing to GCR: gcr.io/callisto-prod/api-service:v1.0.0', 'text-purple-400') },
      { delay: 5300, fn: () => addLog('DEPLOY', 'kubectl apply -f k8s/ (3 replicas)', 'text-purple-400') },
      { delay: 6000, fn: () => { setAgentPhase(p => ({ ...p, deploy: 'success' })); addLog('DEPLOY', '✓ Deployed to GKE: 3/3 pods running', 'text-green-400'); }},
    ];
    const fn = (i: number) => () => seq[i]?.fn();
    const timers = seq.map((s, i) => setTimeout(fn(i), s.delay));
    return () => timers.forEach(clearTimeout);
  }, []);

  const addLog = (tag: string, msg: string, color: string) =>
    setLogs(p => [...p, { tag, msg, color }]);

  const statusIcon = (s: string) => s === 'running' ? <Loader2 className="h-4 w-4 animate-spin text-blue-400" /> : s === 'success' ? <CheckCircle2 className="h-4 w-4 text-green-400" /> : s === 'failed' ? <XCircle className="h-4 w-4 text-red-400" /> : <div className="h-4 w-4 rounded-full border-2 border-muted" />;

  return (
    <div className="h-full overflow-auto bg-gradient-to-br from-background via-red-950/10 to-background p-6 space-y-4">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-red-500/20 rounded-lg"><Rocket className="h-6 w-6 text-red-400" /></div>
        <div><h2 className="text-xl font-bold">CI/CD Pipeline Agents</h2><p className="text-sm text-muted-foreground">Build → Test → Deploy orchestration via Kafka + Jenkins</p></div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {[
          { key: 'build',  label: 'Build Agent',  desc: 'TypeScript → Docker image', icon: Package, color: 'blue'   },
          { key: 'test',   label: 'Test Agent',   desc: 'Jest • 48 unit tests',       icon: Activity,color: 'yellow' },
          { key: 'deploy', label: 'Deploy Agent', desc: 'GKE • 3 replicas',           icon: Rocket,  color: 'purple' },
        ].map(agent => (
          <Card key={agent.key} className={`border ${agentPhase[agent.key] === 'success' ? `border-${agent.color}-500/30 bg-${agent.color}-500/5` : agentPhase[agent.key] === 'running' ? `border-${agent.color}-500/50 bg-${agent.color}-500/10 animate-pulse` : 'border-border'}`}>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <div className="flex items-center gap-2">
                <agent.icon className={`h-5 w-5 text-${agent.color}-400`} />
                <CardTitle className="text-sm">{agent.label}</CardTitle>
              </div>
              {statusIcon(agentPhase[agent.key])}
            </CardHeader>
            <CardContent>
              <div className="text-xs text-muted-foreground mb-2">{agent.desc}</div>
              <Badge variant="outline" className="text-xs capitalize">{agentPhase[agent.key]}</Badge>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-border">
        <CardHeader className="pb-3"><CardTitle className="text-sm flex items-center gap-2"><Terminal className="h-4 w-4" />Live Pipeline Log</CardTitle></CardHeader>
        <CardContent>
          <ScrollArea className="h-[220px] bg-black rounded-lg p-3">
            <div className="space-y-1 font-mono text-xs">
              <AnimatePresence>
                {logs.map((log, i) => (
                  <motion.div key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="flex gap-2">
                    <Badge variant="outline" className={`text-[10px] flex-shrink-0 ${log.color}`}>{log.tag}</Badge>
                    <span className="text-slate-300">{log.msg}</span>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
};

// 11. RESOURCES
const ResourcesScene = () => {
  const [tick, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick(v => v + 1), 1000); return () => clearInterval(t); }, []);

  const cpuData = [28, 35, 42, 38, 55, 67, 72, 60, 58, 63, 71, 68, 74].map((v, i) => ({ x: i, y: v + Math.floor(Math.random() * 5) }));
  const memData = [45, 48, 52, 55, 58, 62, 65, 67, 69, 72, 70, 68, 71].map((v, i) => ({ x: i, y: v }));

  const pods = [
    { name: 'api-service-7f8b9',  status: 'Running', cpu: '12%', mem: '256Mi', node: 'gke-node-1' },
    { name: 'api-service-2c4d1',  status: 'Running', cpu: '8%',  mem: '241Mi', node: 'gke-node-2' },
    { name: 'api-service-9e3f6',  status: 'Running', cpu: '15%', mem: '278Mi', node: 'gke-node-1' },
  ];

  const Bar = ({ h, color }: { h: number; color: string }) => (
    <motion.div className="flex-1 rounded-t" style={{ height: `${h}%`, backgroundColor: color }} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} />
  );

  return (
    <div className="h-full overflow-auto bg-gradient-to-br from-background to-muted/20 p-6 space-y-4">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-500/20 rounded-lg"><Monitor className="h-6 w-6 text-emerald-400" /></div>
          <div><h2 className="text-xl font-bold">Resources Dashboard</h2><p className="text-sm text-muted-foreground">Live GCP Kubernetes metrics after deployment</p></div>
        </div>
        <Badge className="bg-green-600"><CheckCircle2 className="h-3 w-3 mr-1" />3/3 Pods Running</Badge>
      </div>

      <div className="grid grid-cols-4 gap-3">
        {[
          { label: 'CPU Usage',    value: `${56 + (tick % 8)}%`, sub: 'Across cluster',    color: 'text-blue-400',    icon: Cpu          },
          { label: 'Memory',       value: '71%',                  sub: '1.4 GiB / 2 GiB',  color: 'text-purple-400',  icon: MemoryStick  },
          { label: 'Requests/min', value: `${320 + tick * 3}`,   sub: 'GKE load balancer', color: 'text-green-400',   icon: Activity     },
          { label: 'Network I/O',  value: '142 MB/s',            sub: 'Ingress + egress',  color: 'text-orange-400',  icon: Network      },
        ].map(m => (
          <Card key={m.label} className="border-border">
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <CardTitle className="text-xs font-medium">{m.label}</CardTitle>
              <m.icon className={`h-4 w-4 ${m.color}`} />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${m.color}`}>{m.value}</div>
              <p className="text-xs text-muted-foreground">{m.sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Card className="border-border">
          <CardHeader className="pb-3"><CardTitle className="text-sm">CPU History</CardTitle></CardHeader>
          <CardContent>
            <div className="flex items-end gap-1 h-20">
              {cpuData.map((d, i) => <Bar key={i} h={d.y} color="#3b82f6" />)}
            </div>
          </CardContent>
        </Card>
        <Card className="border-border">
          <CardHeader className="pb-3"><CardTitle className="text-sm">Memory History</CardTitle></CardHeader>
          <CardContent>
            <div className="flex items-end gap-1 h-20">
              {memData.map((d, i) => <Bar key={i} h={d.y} color="#8b5cf6" />)}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border">
        <CardHeader className="pb-3"><CardTitle className="text-sm flex items-center gap-2"><Server className="h-4 w-4 text-emerald-400" />GKE Pod Status — api-service (3 replicas)</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-2">
            {pods.map((pod, i) => (
              <motion.div key={pod.name} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.2 }} className="flex items-center justify-between p-2 rounded-lg bg-green-500/10 border border-green-500/20">
                <div className="flex items-center gap-3">
                  <div className="h-2 w-2 rounded-full bg-green-400 animate-pulse" />
                  <span className="text-xs font-mono">{pod.name}</span>
                </div>
                <div className="flex gap-4 text-xs text-muted-foreground">
                  <span>CPU: <strong className="text-foreground">{pod.cpu}</strong></span>
                  <span>MEM: <strong className="text-foreground">{pod.mem}</strong></span>
                  <span>Node: <strong className="text-foreground">{pod.node}</strong></span>
                  <Badge variant="outline" className="text-green-400 border-green-500/30 text-[10px]">Running</Badge>
                </div>
              </motion.div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

// ─────────────── HELPERS ───────────────
function delay(ms: number) { return new Promise(r => setTimeout(r, ms)); }

async function typeText(text: string, setter: (v: string) => void, msPerChar = 60) {
  for (let i = 0; i <= text.length; i++) {
    setter(text.slice(0, i));
    await delay(msPerChar);
  }
}

const SCENE_MAP: Record<string, React.ComponentType> = {
  login:        LoginScene,
  dashboard:    DashboardScene,
  'chat-azure': ChatAzureScene,
  secrets:      SecretsScene,
  integrations: IntegrationsScene,
  clone:        CloneScene,
  graphstore:   GraphStoreScene,
  'chat-gcp':   ChatGCPScene,
  analysis:     AnalysisScene,
  pipeline:     PipelineScene,
  resources:    ResourcesScene,
};

// ─────────────── MAIN COMPONENT ───────────────
export default function EndToEndDemo() {
  const navigate = useNavigate();
  const [currentSceneIdx, setCurrentSceneIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [key, setKey] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const scene = SCENES[currentSceneIdx];
  const SceneComponent = SCENE_MAP[scene.page];

  const goToScene = useCallback((idx: number) => {
    setCurrentSceneIdx(idx);
    setElapsed(0);
    setKey(k => k + 1);
  }, []);

  useEffect(() => {
    if (!playing) return;
    timerRef.current = setInterval(() => {
      setElapsed(e => {
        const next = e + 1;
        if (next >= scene.duration) {
          if (currentSceneIdx < SCENES.length - 1) {
            setTimeout(() => goToScene(currentSceneIdx + 1), 100);
          } else {
            setTimeout(() => goToScene(0), 500);
          }
          return 0;
        }
        return next;
      });
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [playing, currentSceneIdx, scene.duration, goToScene]);

  const progress = (elapsed / scene.duration) * 100;

  return (
    <div className="h-screen w-screen flex flex-col bg-background overflow-hidden">
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-2 border-b bg-card flex-shrink-0 z-50">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate('/')}>
            <ArrowLeft className="h-4 w-4 mr-1" />Back
          </Button>
          <Separator orientation="vertical" className="h-5" />
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center">
              <Rocket className="h-3.5 w-3.5 text-white" />
            </div>
            <span className="text-sm font-semibold">CallistoAI — End-to-End Demo</span>
          </div>
          <Badge variant="outline" className={`text-xs ${scene.color}`}>
            Step {currentSceneIdx + 1}/{SCENES.length}: {scene.label}
          </Badge>
        </div>

        <div className="flex items-center gap-3 w-64">
          <Progress value={progress} className="flex-1 h-1.5" />
          <span className="text-xs text-muted-foreground tabular-nums">{scene.duration - elapsed}s</span>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setPlaying(p => !p)}>
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </Button>
          <Button variant="outline" size="sm" onClick={() => goToScene(0)}>
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Left sidebar */}
        <div className="w-52 flex-shrink-0 border-r bg-card flex flex-col overflow-y-auto">
          <div className="px-4 py-3 border-b flex items-center gap-2 flex-shrink-0">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center">
              <Rocket className="h-4 w-4 text-white" />
            </div>
            <div>
              <div className="text-sm font-bold">Callisto AI</div>
              <div className="text-[10px] text-muted-foreground">CI/CD Automation</div>
            </div>
          </div>

          <div className="px-2 py-2 flex-1">
            <div className="text-[10px] text-muted-foreground px-2 mb-1 uppercase tracking-wide">Navigation</div>
            {scene.page === 'login' ? (
              <div className="px-3 py-2 text-xs text-muted-foreground italic">Sign in to access</div>
            ) : (
              NAV_ITEMS.map((item, i) => {
                const isCurrentPage = item.page === scene.page ||
                  (item.title === 'Chat' && (scene.page === 'chat-azure' || scene.page === 'chat-gcp')) ||
                  (item.title === 'Dependencies' && scene.page === 'graphstore');
                const sceneForPage = SCENES.find(s => s.page === item.page);
                const isVisited = sceneForPage ? SCENES.findIndex(s => s.page === scene.page) >= SCENES.findIndex(s => s.page === item.page) : false;

                return (
                  <button
                    key={item.title}
                    onClick={() => { const idx = SCENES.findIndex(s => s.page === item.page || (item.title === 'Chat' && s.page === 'chat-azure') || (item.title === 'Dependencies' && s.page === 'graphstore')); if (idx >= 0) goToScene(idx); }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors mb-0.5 ${isCurrentPage ? 'bg-primary text-primary-foreground' : isVisited ? 'hover:bg-accent text-foreground' : 'hover:bg-accent/50 text-muted-foreground'}`}
                  >
                    <item.icon className="h-4 w-4 flex-shrink-0" />
                    <span className="truncate">{item.title}</span>
                    {isVisited && !isCurrentPage && <CheckCircle2 className="h-3 w-3 text-green-400 ml-auto flex-shrink-0" />}
                  </button>
                );
              })
            )}
          </div>

          {/* Scene progress list */}
          <div className="border-t px-2 py-3 space-y-1">
            <div className="text-[10px] text-muted-foreground px-2 mb-2 uppercase tracking-wide">Demo Steps</div>
            {SCENES.map((s, i) => (
              <button
                key={s.id}
                onClick={() => goToScene(i)}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-[11px] transition-colors ${i === currentSceneIdx ? 'bg-primary/20 text-primary font-medium' : i < currentSceneIdx ? 'text-muted-foreground hover:bg-accent' : 'text-muted-foreground/50'}`}
              >
                <s.icon className={`h-3 w-3 flex-shrink-0 ${i === currentSceneIdx ? s.color : ''}`} />
                <span className="truncate">{s.label}</span>
                {i < currentSceneIdx && <CheckCircle2 className="h-2.5 w-2.5 text-green-400 ml-auto flex-shrink-0" />}
                {i === currentSceneIdx && <motion.div className="h-1.5 w-1.5 rounded-full bg-primary ml-auto" animate={{ opacity: [1,0,1] }} transition={{ duration: 1, repeat: Infinity }} />}
              </button>
            ))}
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 overflow-hidden relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={key}
              className="absolute inset-0 overflow-auto"
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              transition={{ duration: 0.35, ease: 'easeInOut' }}
            >
              <SceneComponent />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom step indicators */}
      <div className="border-t bg-card px-4 py-2 flex items-center gap-1 flex-shrink-0">
        {SCENES.map((s, i) => (
          <button key={s.id} onClick={() => goToScene(i)} title={s.label} className={`flex-1 h-1.5 rounded-full transition-all ${i === currentSceneIdx ? 'bg-primary' : i < currentSceneIdx ? 'bg-primary/40' : 'bg-muted'}`} />
        ))}
      </div>
    </div>
  );
}
