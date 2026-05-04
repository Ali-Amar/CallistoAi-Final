import { type ComponentType, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  Boxes,
  Bot,
  Database,
  Download,
  FileText,
  GitBranch,
  Rocket,
  Shield,
  TestTube2,
  UserCircle2,
  Workflow,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useUser } from '@/context/UserContext';
import { useHealth } from '@/hooks/use-health';
import { useBuildStatus } from '@/hooks/use-builds';
import { BuildTriggerForm } from '@/components/dashboard/BuildTriggerForm';
import { BuildStatusCard } from '@/components/dashboard/BuildStatusCard';
import { TestTriggerForm } from '@/components/dashboard/TestTriggerForm';
import { TestStatusCard } from '@/components/dashboard/TestStatusCard';
import { DeployTriggerForm } from '@/components/dashboard/DeployTriggerForm';
import { DeployStatusCard } from '@/components/dashboard/DeployStatusCard';
import IntegratedPipeline from '@/components/dashboard/IntegratedPipeline';
import { AgentControlPanel } from '@/components/dashboard/AgentControlPanel';
import { DependencyGraph } from '@/components/dashboard/DependencyGraph';
import { BuildTimeline } from '@/components/dashboard/BuildTimeline';
import { Neo4jGraph } from '@/components/dashboard/Neo4jGraph';
import { AdvancedMetrics } from '@/components/dashboard/AdvancedMetrics';
import { ProjectDownload } from '@/components/dashboard/ProjectDownload';

const PANEL_IDS = [
  'pipeline',
  'build',
  'test',
  'deploy',
  'agents',
  'dependencies',
  'timeline',
  'metrics',
  'database',
  'download',
] as const;

type PanelId = (typeof PANEL_IDS)[number];

interface SetupFormState {
  name: string;
  email: string;
  password: string;
}

export default function Dashboard() {
  const {
    user,
    error,
    isLoading,
    isConfigured,
    setupConfiguration,
    loadConfiguration,
    logout,
  } = useUser();

  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [activeTestTaskId, setActiveTestTaskId] = useState<string | null>(null);
  const [activeDeployTaskId, setActiveDeployTaskId] = useState<string | null>(null);

  const [setupForm, setSetupForm] = useState<SetupFormState>({
    name: '',
    email: '',
    password: '',
  });
  const [loadPassword, setLoadPassword] = useState('');
  const [activePanel, setActivePanel] = useState<PanelId>('pipeline');
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { data: health, isLoading: healthLoading } = useHealth();
  const { data: buildStatus } = useBuildStatus(activeTaskId);

  const systemStatus = useMemo(() => {
    if (healthLoading) {
      return { label: 'Checking systems', color: 'secondary' as const };
    }

    if (!health) {
      return { label: 'Unknown status', color: 'secondary' as const };
    }

    const healthy = health.status === 'healthy' && health.services.kafka && health.services.redis;
    return healthy
      ? { label: 'All systems operational', color: 'default' as const }
      : { label: 'Degraded service state', color: 'destructive' as const };
  }, [health, healthLoading]);

  const cards: Array<{ id: PanelId; title: string; description: string; icon: ComponentType<{ className?: string }> }> = [
    { id: 'pipeline', title: 'Pipeline Overview', description: 'Integrated orchestration controls', icon: Workflow },
    { id: 'build', title: 'Build Operations', description: 'Trigger and monitor build jobs', icon: Boxes },
    { id: 'test', title: 'Test Operations', description: 'Launch and inspect test runs', icon: TestTube2 },
    { id: 'deploy', title: 'Deploy Operations', description: 'Promote versions across environments', icon: Rocket },
    { id: 'agents', title: 'Agent Controls', description: 'Execute and inspect service agents', icon: Bot },
    { id: 'dependencies', title: 'Dependency Graph', description: 'Service relationships and impact', icon: GitBranch },
    { id: 'timeline', title: 'Build Timeline', description: 'Recent event stream and history', icon: FileText },
    { id: 'metrics', title: 'Performance Metrics', description: 'System and runtime indicators', icon: Activity },
    { id: 'database', title: 'Graph Database', description: 'Neo4j relationships and queries', icon: Database },
    { id: 'download', title: 'Project Download', description: 'Fetch repository and prep context', icon: Download },
  ];

  const handleSetupSubmit = async () => {
    try {
      setSubmitError(null);
      await setupConfiguration(setupForm.name, setupForm.email, setupForm.password);
      setSetupForm({ name: '', email: '', password: '' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to setup configuration';
      setSubmitError(message);
    }
  };

  const handleLoadSubmit = async () => {
    try {
      setSubmitError(null);
      await loadConfiguration(loadPassword);
      setLoadPassword('');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load configuration';
      setSubmitError(message);
    }
  };

  const renderActivePanel = () => {
    if (!user) {
      return (
        <Card className="border-dashed border-2 border-accent/40">
          <CardHeader>
            <CardTitle>Configuration Locked</CardTitle>
            <CardDescription>
              Load your local configuration password to access the interactive dashboard panels.
            </CardDescription>
          </CardHeader>
        </Card>
      );
    }

    switch (activePanel) {
      case 'pipeline':
        return <IntegratedPipeline />;
      case 'build':
        return (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <BuildTriggerForm onBuildTriggered={setActiveTaskId} />
            <BuildStatusCard taskId={activeTaskId} />
          </div>
        );
      case 'test':
        return (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <TestTriggerForm onTestTriggered={setActiveTestTaskId} />
            <TestStatusCard taskId={activeTestTaskId} />
          </div>
        );
      case 'deploy':
        return (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <DeployTriggerForm onDeployTriggered={setActiveDeployTaskId} />
            <DeployStatusCard taskId={activeDeployTaskId} />
          </div>
        );
       case 'agents':
         return <AgentControlPanel />;
       case 'dependencies':
         return <DependencyGraph />;
       case 'timeline':
         return <BuildTimeline />;
       case 'metrics':
         return <AdvancedMetrics />;
       case 'database':
         return <Neo4jGraph />;
       case 'download':
         return <ProjectDownload />;
       default:
         return <IntegratedPipeline />;
     }
   };

   return (
     <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,_hsl(var(--accent)/0.15),_transparent_35%),linear-gradient(165deg,_hsl(var(--background)),_hsl(var(--muted)))]">
       <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
         <motion.div
           initial={{ opacity: 0, y: -10 }}
           animate={{ opacity: 1, y: 0 }}
           transition={{ duration: 0.35 }}
           className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between"
         >
           <div>
             <h1 className="text-4xl md:text-5xl font-black tracking-tight text-foreground">Callisto Console</h1>
             <p className="text-muted-foreground mt-2 max-w-2xl">
               Local-first CI/CD orchestration with encrypted profile and secrets storage.
             </p>
           </div>
           <div className="flex items-center gap-3">
             <Badge variant={systemStatus.color} className="px-4 py-2 text-sm">
               {systemStatus.label}
             </Badge>
             {user && (
               <Button variant="outline" onClick={logout}>
                 Lock Configuration
               </Button>
             )}
           </div>
         </motion.div>

         {(error || submitError) && (
           <Alert variant="destructive">
             <Shield className="h-4 w-4" />
             <AlertTitle>Configuration Notice</AlertTitle>
             <AlertDescription>{submitError || error}</AlertDescription>
           </Alert>
         )}

         <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
           {!user && (
             <Card className="border-accent/30 bg-card/80 backdrop-blur-sm">
               <CardHeader>
                 <CardTitle className="flex items-center gap-2">
                   <UserCircle2 className="h-5 w-5" />
                   Basic Details
                 </CardTitle>
                 <CardDescription>
                   First-time setup: enter your name and official email, then set the local encryption password.
                 </CardDescription>
               </CardHeader>
               <CardContent className="space-y-3">
                 <div className="space-y-2">
                   <Label htmlFor="config-name">User name</Label>
                   <Input
                     id="config-name"
                     placeholder="Your name"
                     value={setupForm.name}
                     onChange={(event) => setSetupForm((prev) => ({ ...prev, name: event.target.value }))}
                   />
                 </div>
                 <div className="space-y-2">
                   <Label htmlFor="config-email">Official email</Label>
                   <Input
                     id="config-email"
                     type="email"
                     placeholder="you@company.com"
                     value={setupForm.email}
                     onChange={(event) => setSetupForm((prev) => ({ ...prev, email: event.target.value }))}
                   />
                 </div>
                 <div className="space-y-2">
                   <Label htmlFor="config-password">Password (used for local encryption)</Label>
                   <Input
                     id="config-password"
                     type="password"
                     placeholder="At least 8 characters"
                     value={setupForm.password}
                     onChange={(event) => setSetupForm((prev) => ({ ...prev, password: event.target.value }))}
                   />
                 </div>
                 <Button onClick={handleSetupSubmit} disabled={isLoading} className="w-full">
                   Save Configuration
                 </Button>
               </CardContent>
             </Card>
           )}

           <Card className="border-primary/30 bg-card/80 backdrop-blur-sm">
             <CardHeader>
               <CardTitle>Load Configuration</CardTitle>
               <CardDescription>
                 Enter your password to unlock encrypted local profile and secret data from SQLite.
               </CardDescription>
             </CardHeader>
             <CardContent className="space-y-3">
               {user && 
                 <div className="space-y-2">
                   <p className="text-sm text-muted-foreground">Configuration loaded for:</p>
                   <p className="font-semibold">{user.name}</p>
                   <p className="text-sm text-muted-foreground">{user.email}</p>
                 </div>
               }
               {(
                 <>
                   <div className="space-y-2">
                     <Label htmlFor="load-password">Password</Label>
                     <Input
                       id="load-password"
                       type="password"
                       placeholder={isConfigured ? 'Enter your configuration password' : 'Setup first to enable loading'}
                       value={loadPassword}
                       onChange={(event) => setLoadPassword(event.target.value)}
                       disabled={!isConfigured}
                     />
                   </div>
                   <Button onClick={handleLoadSubmit} disabled={!isConfigured || isLoading} className="w-full">
                     Load Configuration
                   </Button>
                 </>
               )}
             </CardContent>
           </Card>
         </div>

         <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
           {cards.map((card, index) => {
             const Icon = card.icon;
             const active = activePanel === card.id;
             return (
               <motion.button
                 key={card.id}
                 initial={{ opacity: 0, y: 10 }}
                 animate={{ opacity: 1, y: 0 }}
                 transition={{ duration: 0.25, delay: index * 0.03 }}
                 onClick={() => setActivePanel(card.id)}
                 className={`text-left rounded-xl p-4 border transition-all ${
                   active
                     ? 'bg-primary text-primary-foreground border-primary shadow-lg'
                     : 'bg-card/85 border-border hover:border-accent hover:-translate-y-0.5'
                 }`}
               >
                 <Icon className="h-5 w-5 mb-3" />
                 <p className="font-semibold text-sm">{card.title}</p>
                 <p className={`text-xs mt-1 ${active ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>
                   {card.description}
                 </p>
               </motion.button>
             );
           })}
         </div>

         <Card className="border-primary/20 bg-card/85 backdrop-blur-sm">
           <CardHeader>
             <CardTitle>{cards.find((c) => c.id === activePanel)?.title}</CardTitle>
             <CardDescription>{cards.find((c) => c.id === activePanel)?.description}</CardDescription>
           </CardHeader>
           <CardContent>
             {renderActivePanel()}
           </CardContent>
         </Card>

         {buildStatus?.status && (
           <p className="text-xs text-muted-foreground">
             Latest build status: <span className="font-semibold">{buildStatus.status}</span>
           </p>
         )}
       </div>
     </div>
   );
 }
