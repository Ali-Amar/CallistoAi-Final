import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';
import { FolderGit2, Github, Gitlab, Key, CheckCircle2, Loader2, File, Folder, Sparkles, Download, ChevronRight, ChevronDown } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Alert, AlertDescription, AlertTitle } from '../ui/alert';

interface FileNode {
  name: string;
  type: 'file' | 'folder';
  children?: FileNode[];
}

const fileTree: FileNode[] = [
  { name: 'src', type: 'folder', children: [
    { name: 'index.ts', type: 'file' },
    { name: 'auth.ts', type: 'file' },
    { name: 'config.ts', type: 'file' }
  ]},
  { name: 'tests', type: 'folder', children: [
    { name: 'auth.test.ts', type: 'file' }
  ]},
  { name: 'package.json', type: 'file' },
  { name: 'README.md', type: 'file' }
];

export default function SmartDownloadDemo() {
  const [phase, setPhase] = useState<'form' | 'detecting' | 'credentials' | 'cloning' | 'complete'>('form');
  const [detectedPlatform, setDetectedPlatform] = useState('');
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set(['src']));

  useEffect(() => {
    if (phase === 'form') {
      const timer = setTimeout(() => setPhase('detecting'), 2000);
      return () => clearTimeout(timer);
    }
    if (phase === 'detecting') {
      const timer = setTimeout(() => {
        setDetectedPlatform('GitHub');
        setPhase('credentials');
      }, 1500);
      return () => clearTimeout(timer);
    }
    if (phase === 'credentials') {
      const timer = setTimeout(() => setPhase('cloning'), 1800);
      return () => clearTimeout(timer);
    }
    if (phase === 'cloning') {
      const timer = setTimeout(() => {
        setExpandedFolders(new Set(['src', 'tests']));
        setPhase('complete');
      }, 2200);
      return () => clearTimeout(timer);
    }
    if (phase === 'complete') {
      const timer = setTimeout(() => {
        setPhase('form');
        setDetectedPlatform('');
        setExpandedFolders(new Set(['src']));
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [phase]);

  const toggleFolder = (name: string) => {
    setExpandedFolders(prev => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const renderFileTree = (nodes: FileNode[], depth = 0) => {
    return nodes.map((node, i) => (
      <motion.div
        key={node.name}
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: i * 0.1 }}
        style={{ paddingLeft: `${depth * 16}px` }}
      >
        <div
          className="flex items-center gap-2 py-1 px-2 hover:bg-accent rounded cursor-pointer text-sm"
          onClick={() => node.type === 'folder' && toggleFolder(node.name)}
        >
          {node.type === 'folder' ? (
            <>
              {expandedFolders.has(node.name) ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
              <Folder className="h-3 w-3 text-blue-400" />
            </>
          ) : (
            <>
              <div className="w-3" />
              <File className="h-3 w-3 text-slate-400" />
            </>
          )}
          <span className="text-foreground font-mono">{node.name}</span>
        </div>
        {node.type === 'folder' && expandedFolders.has(node.name) && node.children && (
          <div>{renderFileTree(node.children, depth + 1)}</div>
        )}
      </motion.div>
    ));
  };

  return (
    <div className="h-full w-full bg-gradient-to-br from-background to-muted/20 p-6">
      <div className="max-w-6xl mx-auto h-full flex flex-col">
        <div className="flex items-center gap-3 mb-4">
          <div className="h-10 w-10 rounded-lg bg-primary/20 border border-primary/30 flex items-center justify-center">
            <FolderGit2 className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-foreground">Smart Project Download</h2>
            <p className="text-xs text-muted-foreground">LLM platform detection + Automatic credential lookup</p>
          </div>
        </div>

        <div className="grid grid-cols-5 gap-4 flex-1">
          <Card className="col-span-2 border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Download className="h-4 w-4" />
                Clone Configuration
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2">
                <Label className="text-xs">Repository URL</Label>
                <Input
                  value="https://github.com/user/auth-service"
                  className="text-xs font-mono"
                  disabled={phase !== 'form'}
                />
              </div>

              {phase === 'detecting' && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <Alert className="border-blue-500/30 bg-blue-500/10">
                    <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                    <AlertTitle className="text-sm">Analyzing URL...</AlertTitle>
                    <AlertDescription className="text-xs">
                      LLM inference determining platform
                    </AlertDescription>
                  </Alert>
                </motion.div>
              )}

              {detectedPlatform && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                  <Alert className="border-green-500/30 bg-green-500/10">
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                    <AlertTitle className="text-sm">Platform Detected</AlertTitle>
                    <AlertDescription className="text-xs flex items-center gap-2">
                      <Github className="h-3 w-3" />
                      {detectedPlatform}
                    </AlertDescription>
                  </Alert>
                </motion.div>
              )}

              {phase === 'credentials' && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <Alert className="border-yellow-500/30 bg-yellow-500/10">
                    <Key className="h-4 w-4 text-yellow-500" />
                    <AlertTitle className="text-sm">Retrieving Credentials</AlertTitle>
                    <AlertDescription className="text-xs">
                      Decrypting stored token for {detectedPlatform}
                    </AlertDescription>
                  </Alert>
                </motion.div>
              )}

              {phase === 'cloning' && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <Alert className="border-cyan-500/30 bg-cyan-500/10">
                    <Loader2 className="h-4 w-4 animate-spin text-cyan-500" />
                    <AlertTitle className="text-sm">Cloning Repository</AlertTitle>
                    <AlertDescription className="text-xs">
                      Receiving objects from remote...
                    </AlertDescription>
                  </Alert>
                </motion.div>
              )}

              {phase === 'complete' && (
                <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
                  <Alert className="border-green-500/30 bg-green-500/10">
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                    <AlertTitle className="text-sm">Clone Successful!</AlertTitle>
                    <AlertDescription className="text-xs">
                      Project ready • Auto-scan initiated
                    </AlertDescription>
                  </Alert>
                </motion.div>
              )}

              {phase === 'form' && (
                <Button className="w-full" size="sm">
                  <Sparkles className="h-3 w-3 mr-2" />
                  Smart Clone with LLM
                </Button>
              )}
            </CardContent>
          </Card>

          <Card className="col-span-3 border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Folder className="h-4 w-4 text-blue-400" />
                  Project Structure
                </div>
                {phase === 'complete' && (
                  <Badge variant="outline" className="text-xs">
                    6 files • TypeScript
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {phase !== 'form' && phase !== 'detecting' ? (
                <div className="space-y-1 font-mono text-sm">
                  {renderFileTree(fileTree)}
                </div>
              ) : (
                <div className="flex items-center justify-center h-[300px] text-muted-foreground text-sm">
                  File tree will appear after clone
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {phase === 'complete' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-3"
          >
            <Alert className="border-primary/30 bg-primary/10">
              <Sparkles className="h-4 w-4 text-primary" />
              <AlertTitle className="text-sm">Smart Features Active</AlertTitle>
              <AlertDescription className="text-xs">
                Code graph scan and architecture detection running automatically
              </AlertDescription>
            </Alert>
          </motion.div>
        )}
      </div>
    </div>
  );
}
