import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';
import { FolderGit2, Github, Gitlab, Key, CheckCircle2, Loader2, FileTree, ChevronRight, ChevronDown, File, Folder, Sparkles, Database, Download } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Alert, AlertDescription } from '../ui/alert';

interface FileNode {
  name: string;
  type: 'file' | 'folder';
  children?: FileNode[];
}

const fileTree: FileNode[] = [
  { name: 'src', type: 'folder', children: [
    { name: 'index.ts', type: 'file' },
    { name: 'auth.ts', type: 'file' },
    { name: 'database.ts', type: 'file' }
  ]},
  { name: 'tests', type: 'folder', children: [
    { name: 'auth.test.ts', type: 'file' }
  ]},
  { name: 'package.json', type: 'file' },
  { name: 'tsconfig.json', type: 'file' },
  { name: 'README.md', type: 'file' }
];

export default function SmartDownloadDemo() {
  const [phase, setPhase] = useState<'form' | 'detecting' | 'credentials' | 'cloning' | 'scanning' | 'complete'>('form');
  const [detectedPlatform, setDetectedPlatform] = useState<string>('');
  const [url] = useState('https://github.com/user/auth-service');
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set(['src']));
  const [scannedFiles, setScannedFiles] = useState(0);
  const [stats, setStats] = useState({ files: 0, folders: 0, language: '' });
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [logs, setLogs] = useState<string[]>([]);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (currentStepIndex >= steps.length) {
      const timer = setTimeout(() => {
        setCurrentStepIndex(0);
        setCompletedSteps([]);
        setLogs([]);
        setProgress(0);
      }, 3000);
      return () => clearTimeout(timer);
    }

    const step = steps[currentStepIndex];
    const stepLogs: Record<string, string[]> = {
      url: [
        'Analyzing URL: github.com/user/project',
        'LLM inference: Platform identified as GitHub',
        'Repository: user/project, Branch: main'
      ],
      creds: [
        'Looking up credentials for platform: GitHub',
        'Found encrypted token in local storage',
        'Decrypting credentials...',
        'Credentials validated successfully'
      ],
      clone: [
        'Initializing git clone...',
        'Cloning repository to: downloaded-projects/project-a3f8',
        'Receiving objects: 100% (452/452)',
        'Clone completed successfully'
      ],
      scan: [
        'Starting code graph scan...',
        'Scanning 87 files with BFS traversal',
        'Building dependency graph in Neo4j',
        'Graph scan complete: 87 nodes, 124 edges'
      ],
      architecture: [
        'Analyzing architecture signals...',
        'Max-heap scoring: Microservices (42 pts)',
        'LLM confirmation: Architecture detected',
        'Deployment strategy mapped'
      ]
    };

    const currentLogs = stepLogs[step.phase] || [];
    let logIndex = 0;

    const addLogs = () => {
      if (logIndex < currentLogs.length) {
        setLogs(prev => [...prev, currentLogs[logIndex]]);
        logIndex++;
        setTimeout(addLogs, 500);
      } else {
        setTimeout(() => {
          setCompletedSteps(prev => [...prev, currentStepIndex]);
          setProgress(((currentStepIndex + 1) / steps.length) * 100);
          setTimeout(() => setCurrentStepIndex(prev => prev + 1), 800);
        }, 500);
      }
    };

    addLogs();
  }, [currentStepIndex]);

  return (
    <div className="h-full w-full bg-gradient-to-br from-slate-950 via-yellow-950/20 to-slate-950 p-8">
      <div className="max-w-7xl mx-auto h-full flex flex-col">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-lg bg-yellow-500/20 flex items-center justify-center">
              <FolderGit2 className="h-6 w-6 text-yellow-400" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-white">Smart Project Download</h2>
              <p className="text-sm text-slate-400">LLM-powered multi-platform cloning + auto-scan</p>
            </div>
          </div>
          <Badge variant="outline" className="text-yellow-400 border-yellow-400">
            Step {currentStepIndex + 1} of {steps.length}
          </Badge>
        </div>

        <Progress value={progress} className="mb-6" />

        <div className="grid grid-cols-2 gap-6 flex-1">
          <Card className="bg-slate-900/50 border-slate-700">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <GitBranch className="h-5 w-5 text-yellow-400" />
                Pipeline Steps
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {steps.map((step, i) => {
                const isActive = i === currentStepIndex;
                const isCompleted = completedSteps.includes(i);
                const isPending = i > currentStepIndex;

                return (
                  <motion.div
                    key={step.phase}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className={`p-4 rounded-lg border transition-all ${
                      isActive
                        ? 'bg-yellow-500/20 border-yellow-500/50'
                        : isCompleted
                        ? 'bg-green-500/10 border-green-500/30'
                        : 'bg-slate-800/30 border-slate-700/30'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`flex-shrink-0 ${
                        isActive ? 'text-yellow-400' :
                        isCompleted ? 'text-green-400' :
                        'text-slate-600'
                      }`}>
                        {isActive && <Loader2 className="h-5 w-5 animate-spin" />}
                        {isCompleted && <CheckCircle className="h-5 w-5" />}
                        {isPending && <step.icon className="h-5 w-5" />}
                      </div>
                      <div className="flex-1">
                        <div className={`font-semibold ${
                          isActive ? 'text-yellow-300' :
                          isCompleted ? 'text-green-300' :
                          'text-slate-500'
                        }`}>
                          {step.label}
                        </div>
                        <div className="text-xs text-slate-400 mt-1">
                          {step.description}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card className="bg-slate-900/50 border-slate-700">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <Bot className="h-5 w-5 text-cyan-400" />
                  Live Logs
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[350px] overflow-y-auto space-y-1 font-mono text-xs">
                  <AnimatePresence>
                    {logs.map((log, i) => (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="flex items-start gap-2 text-slate-300"
                      >
                        <span className="text-slate-600">[{new Date().toLocaleTimeString()}]</span>
                        <span className="text-cyan-400">→</span>
                        <span>{log}</span>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-yellow-900/20 to-green-900/20 border-yellow-500/30">
              <CardContent className="p-4">
                <div className="text-sm text-slate-300 space-y-2">
                  <div className="font-semibold text-yellow-400">Smart Features:</div>
                  <ul className="space-y-1 text-xs">
                    <li className="flex items-start gap-2">
                      <CheckCircle className="h-3 w-3 mt-0.5 text-green-400 flex-shrink-0" />
                      <span>LLM infers platform (GitHub, GitLab, BitBucket, Azure DevOps)</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle className="h-3 w-3 mt-0.5 text-green-400 flex-shrink-0" />
                      <span>Automatic credential lookup and decryption</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle className="h-3 w-3 mt-0.5 text-green-400 flex-shrink-0" />
                      <span>Fire-and-forget code graph + architecture scan</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle className="h-3 w-3 mt-0.5 text-green-400 flex-shrink-0" />
                      <span>Results stored in Neo4j for instant LLM context</span>
                    </li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
