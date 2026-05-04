import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';
import { Globe, FileCode, CheckCircle, Package, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Progress } from '../ui/progress';

interface LanguageData {
  name: string;
  count: number;
  percentage: number;
  color: string;
}

const languages: LanguageData[] = [
  { name: 'TypeScript', count: 45, percentage: 52, color: 'bg-blue-500' },
  { name: 'JavaScript', count: 18, percentage: 21, color: 'bg-yellow-500' },
  { name: 'Python', count: 15, percentage: 17, color: 'bg-green-500' },
  { name: 'Go', count: 6, percentage: 7, color: 'bg-cyan-500' },
  { name: 'Rust', count: 3, percentage: 3, color: 'bg-orange-500' }
];

export default function LanguageDetectionDemo() {
  const [phase, setPhase] = useState<'scanning' | 'detecting' | 'frameworks' | 'complete'>('scanning');
  const [scannedFiles, setScannedFiles] = useState(0);
  const [detectedLanguages, setDetectedLanguages] = useState<LanguageData[]>([]);
  const [packageManager, setPackageManager] = useState('');
  const [frameworks, setFrameworks] = useState<string[]>([]);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (phase === 'scanning') {
      const interval = setInterval(() => {
        setScannedFiles(prev => {
          const next = prev + 3;
          setProgress((next / 87) * 33);
          if (next >= 87) {
            clearInterval(interval);
            setPhase('detecting');
            return 87;
          }
          return next;
        });
      }, 100);
      return () => clearInterval(interval);
    }

    if (phase === 'detecting') {
      let index = 0;
      const interval = setInterval(() => {
        if (index < languages.length) {
          setDetectedLanguages(prev => [...prev, languages[index]]);
          setProgress(33 + ((index + 1) / languages.length * 33));
          index++;
        } else {
          clearInterval(interval);
          setTimeout(() => {
            setPackageManager('npm (package.json detected)');
            setPhase('frameworks');
          }, 500);
        }
      }, 500);
      return () => clearInterval(interval);
    }

    if (phase === 'frameworks') {
      const frameworkList = ['React', 'Express', 'FastAPI', 'Gin'];
      let index = 0;
      const interval = setInterval(() => {
        if (index < frameworkList.length) {
          setFrameworks(prev => [...prev, frameworkList[index]]);
          setProgress(66 + ((index + 1) / frameworkList.length * 34));
          index++;
        } else {
          clearInterval(interval);
          setPhase('complete');
          setTimeout(() => {
            setScannedFiles(0);
            setDetectedLanguages([]);
            setPackageManager('');
            setFrameworks([]);
            setProgress(0);
            setPhase('scanning');
          }, 3000);
        }
      }, 600);
      return () => clearInterval(interval);
    }
  }, [phase]);

  return (
    <div className="h-full w-full bg-gradient-to-br from-slate-950 via-green-950/20 to-slate-950 p-8">
      <div className="max-w-7xl mx-auto h-full flex flex-col">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-lg bg-green-500/20 flex items-center justify-center">
              <Globe className="h-6 w-6 text-green-400" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-white">Language Detection</h2>
              <p className="text-sm text-slate-400">Zero-config platform agnosticism</p>
            </div>
          </div>
          <Badge variant="outline" className="text-green-400 border-green-400">
            {phase === 'scanning' && 'Scanning Files'}
            {phase === 'detecting' && 'Detecting Languages'}
            {phase === 'frameworks' && 'Fingerprinting Frameworks'}
            {phase === 'complete' && 'Complete'}
          </Badge>
        </div>

        <Progress value={progress} className="mb-6" />

        <div className="grid grid-cols-2 gap-6 flex-1">
          <div className="space-y-4">
            <Card className="bg-slate-900/50 border-slate-700">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <FileCode className="h-5 w-5 text-green-400" />
                  File Scan
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between p-4 rounded-lg bg-green-500/10 border border-green-500/30">
                  <div>
                    <div className="text-3xl font-bold text-green-400">{scannedFiles}</div>
                    <div className="text-sm text-slate-400">Files Analyzed</div>
                  </div>
                  {phase === 'scanning' && <Loader2 className="h-8 w-8 text-green-400 animate-spin" />}
                  {phase !== 'scanning' && <CheckCircle className="h-8 w-8 text-green-400" />}
                </div>
              </CardContent>
            </Card>

            <Card className="bg-slate-900/50 border-slate-700">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <Package className="h-5 w-5 text-blue-400" />
                  Package Manager
                </CardTitle>
              </CardHeader>
              <CardContent>
                <AnimatePresence>
                  {packageManager && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-4 rounded-lg bg-blue-500/10 border border-blue-500/30"
                    >
                      <div className="text-lg font-semibold text-blue-400">{packageManager}</div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </CardContent>
            </Card>

            <Card className="bg-slate-900/50 border-slate-700">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-purple-400" />
                  Detected Frameworks
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <AnimatePresence>
                  {frameworks.map((framework, i) => (
                    <motion.div
                      key={framework}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.1 }}
                      className="flex items-center gap-2 p-3 rounded-lg bg-purple-500/10 border border-purple-500/30"
                    >
                      <CheckCircle className="h-4 w-4 text-purple-400" />
                      <div className="text-sm text-slate-300">{framework}</div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </CardContent>
            </Card>
          </div>

          <Card className="bg-slate-900/50 border-slate-700">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <Globe className="h-5 w-5 text-green-400" />
                Language Breakdown
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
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
                        <div className="text-sm font-semibold text-white">{lang.name}</div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className="text-slate-400 border-slate-600">
                          {lang.count} files
                        </Badge>
                        <div className="text-lg font-bold text-white w-12 text-right">{lang.percentage}%</div>
                      </div>
                    </div>
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${lang.percentage}%` }}
                      transition={{ duration: 0.8, delay: i * 0.1 + 0.2 }}
                      className={`h-2 rounded-full ${lang.color}`}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>

              {detectedLanguages.length > 0 && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 1 }}
                  className="mt-6 p-4 rounded-lg bg-gradient-to-r from-green-500/10 to-blue-500/10 border border-green-500/30"
                >
                  <div className="text-sm text-slate-300">
                    <strong className="text-green-400">Primary:</strong> {detectedLanguages[0]?.name}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    Platform is fully agnostic — no configuration required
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
