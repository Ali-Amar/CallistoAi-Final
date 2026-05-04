import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';
import { Globe, File, Folder, ChevronRight, ChevronDown, Package, CheckCircle2, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';

interface FileNode {
  name: string;
  language: string;
  icon: string;
}

interface LanguageData {
  name: string;
  files: number;
  percentage: number;
  color: string;
}

const sampleFiles: FileNode[] = [
  { name: 'index.ts', language: 'TypeScript', icon: 'TS' },
  { name: 'auth.ts', language: 'TypeScript', icon: 'TS' },
  { name: 'server.js', language: 'JavaScript', icon: 'JS' },
  { name: 'main.py', language: 'Python', icon: 'PY' },
  { name: 'handler.go', language: 'Go', icon: 'GO' },
  { name: 'utils.rs', language: 'Rust', icon: 'RS' }
];

const languages: LanguageData[] = [
  { name: 'TypeScript', files: 42, percentage: 48, color: 'bg-blue-500' },
  { name: 'JavaScript', files: 18, percentage: 21, color: 'bg-yellow-500' },
  { name: 'Python', files: 15, percentage: 17, color: 'bg-green-500' },
  { name: 'Go', files: 8, percentage: 9, color: 'bg-cyan-500' },
  { name: 'Rust', files: 4, percentage: 5, color: 'bg-orange-500' }
];

export default function LanguageDetectionDemo() {
  const [phase, setPhase] = useState<'scanning' | 'detecting' | 'frameworks' | 'complete'>('scanning');
  const [scannedFiles, setScannedFiles] = useState<FileNode[]>([]);
  const [detectedLanguages, setDetectedLanguages] = useState<LanguageData[]>([]);
  const [packageManager, setPackageManager] = useState('');
  const [frameworks, setFrameworks] = useState<string[]>([]);
  const [expandedSrc, setExpandedSrc] = useState(true);

  useEffect(() => {
    if (phase === 'scanning') {
      let index = 0;
      const interval = setInterval(() => {
        if (index < sampleFiles.length) {
          setScannedFiles(prev => [...prev, sampleFiles[index]]);
          index++;
        } else {
          clearInterval(interval);
          setPhase('detecting');
        }
      }, 400);
      return () => clearInterval(interval);
    }

    if (phase === 'detecting') {
      let index = 0;
      const interval = setInterval(() => {
        if (index < languages.length) {
          setDetectedLanguages(prev => [...prev, languages[index]]);
          index++;
        } else {
          clearInterval(interval);
          setTimeout(() => {
            setPackageManager('npm');
            setPhase('frameworks');
          }, 500);
        }
      }, 400);
      return () => clearInterval(interval);
    }

    if (phase === 'frameworks') {
      const fws = ['React', 'Express', 'FastAPI', 'Gin'];
      let index = 0;
      const interval = setInterval(() => {
        if (index < fws.length) {
          setFrameworks(prev => [...prev, fws[index]]);
          index++;
        } else {
          clearInterval(interval);
          setPhase('complete');
          setTimeout(() => {
            setScannedFiles([]);
            setDetectedLanguages([]);
            setPackageManager('');
            setFrameworks([]);
            setPhase('scanning');
          }, 3000);
        }
      }, 500);
      return () => clearInterval(interval);
    }
  }, [phase]);

  return (
    <div className="h-full w-full bg-gradient-to-br from-background via-green-950/10 to-background p-6">
      <div className="max-w-7xl mx-auto h-full flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-green-500/20 border border-green-500/30 flex items-center justify-center">
              <Globe className="h-5 w-5 text-green-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">Language Detection</h2>
              <p className="text-xs text-muted-foreground">Zero-config platform agnosticism • 13+ languages</p>
            </div>
          </div>
          <Badge variant="outline" className="text-green-400">
            {phase === 'scanning' && 'Scanning Files'}
            {phase === 'detecting' && 'Analyzing Languages'}
            {phase === 'frameworks' && 'Detecting Frameworks'}
            {phase === 'complete' && 'Complete'}
          </Badge>
        </div>

        <div className="grid grid-cols-5 gap-4 flex-1">
          <div className="col-span-2 space-y-3">
            <Card className="border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Folder className="h-4 w-4" />
                  File Tree Scan
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 font-mono">
                <div
                  className="flex items-center gap-2 py-1 px-2 hover:bg-accent rounded cursor-pointer text-sm"
                  onClick={() => setExpandedSrc(!expandedSrc)}
                >
                  {expandedSrc ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                  <Folder className="h-3 w-3 text-blue-400" />
                  <span className="text-foreground">src/</span>
                  <Badge variant="secondary" className="text-xs ml-auto">{scannedFiles.length}</Badge>
                </div>
                {expandedSrc && (
                  <div className="pl-6 space-y-1">
                    <AnimatePresence>
                      {scannedFiles.map((file, i) => (
                        <motion.div
                          key={file.name}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.05 }}
                          className="flex items-center gap-2 py-1 px-2 text-xs"
                        >
                          <div className="w-3" />
                          <File className="h-3 w-3 text-slate-400" />
                          <span className="text-foreground">{file.name}</span>
                          <Badge variant="outline" className="text-[10px] ml-auto">{file.icon}</Badge>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </CardContent>
            </Card>

            {packageManager && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <Card className="border-blue-500/30 bg-blue-500/10">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs flex items-center gap-2">
                      <Package className="h-3 w-3 text-blue-400" />
                      Package Manager
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-2">
                      <Badge className="bg-blue-500">{packageManager}</Badge>
                      <span className="text-xs text-muted-foreground">Detected from package.json</span>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {frameworks.length > 0 && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <Card className="border-purple-500/30 bg-purple-500/10">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs flex items-center gap-2">
                      <CheckCircle2 className="h-3 w-3 text-purple-400" />
                      Frameworks
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-1">
                    {frameworks.map((fw, i) => (
                      <motion.div
                        key={fw}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.1 }}
                        className="flex items-center gap-2 text-xs"
                      >
                        <CheckCircle2 className="h-3 w-3 text-green-400" />
                        <span className="text-foreground">{fw}</span>
                      </motion.div>
                    ))}
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </div>

          <Card className="col-span-3 border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Globe className="h-4 w-4 text-green-400" />
                Language Breakdown
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {phase === 'scanning' && (
                <div className="flex items-center justify-center h-[250px]">
                  <div className="text-center space-y-2">
                    <Loader2 className="h-8 w-8 animate-spin mx-auto text-green-400" />
                    <p className="text-sm text-muted-foreground">Scanning repository...</p>
                  </div>
                </div>
              )}

              <AnimatePresence>
                {detectedLanguages.map((lang, i) => (
                  <motion.div
                    key={lang.name}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className="space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className={`h-3 w-3 rounded-full ${lang.color}`} />
                        <span className="text-sm font-medium text-foreground">{lang.name}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge variant="secondary" className="text-xs">{lang.files} files</Badge>
                        <span className="text-base font-bold text-foreground w-12 text-right">{lang.percentage}%</span>
                      </div>
                    </div>
                    <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${lang.percentage}%` }}
                        transition={{ duration: 0.8, delay: i * 0.1 + 0.2 }}
                        className={`h-2 ${lang.color}`}
                      />
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>

              {phase === 'complete' && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="mt-4 p-3 rounded-lg bg-green-500/10 border border-green-500/30"
                >
                  <div className="text-sm text-foreground">
                    <strong className="text-green-400">Primary:</strong> {detectedLanguages[0]?.name}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    Platform is fully agnostic • Zero configuration required
                  </div>
                </motion.div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
