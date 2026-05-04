import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Terminal, Download, Copy, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';

export interface CLICommand {
  category: string;
  commands: {
    name: string;
    description: string;
    usage: string;
  }[];
}

const CLI_COMMANDS: CLICommand[] = [
  {
    category: 'Chat',
    commands: [
      {
        name: 'callisto chat',
        description: 'Interactive chat with AI (streaming, WebSocket support)',
        usage: 'callisto chat',
      },
    ],
  },
  {
    category: 'Build',
    commands: [
      {
        name: 'callisto build',
        description: 'Build management with watch mode',
        usage: 'callisto build [trigger|status|logs|cancel|list]',
      },
    ],
  },
  {
    category: 'Test',
    commands: [
      {
        name: 'callisto test',
        description: 'Test execution with coverage',
        usage: 'callisto test [run|status|logs|history]',
      },
    ],
  },
  {
    category: 'Deploy',
    commands: [
      {
        name: 'callisto deploy',
        description: 'Multi-platform deployment (Cloud Run, GKE, App Engine)',
        usage: 'callisto deploy [start|status|logs|rollback|scale|health]',
      },
    ],
  },
  {
    category: 'Pipeline',
    commands: [
      {
        name: 'callisto pipeline',
        description: 'YAML-based pipeline automation',
        usage: 'callisto pipeline [trigger|status|logs|cancel|list]',
      },
    ],
  },
  {
    category: 'Configuration',
    commands: [
      {
        name: 'callisto config',
        description: 'Configuration management',
        usage: 'callisto config [get|set|reset|validate|list]',
      },
    ],
  },
  {
    category: 'Initialization',
    commands: [
      {
        name: 'callisto init',
        description: 'Project initialization with templates',
        usage: 'callisto init',
      },
    ],
  },
  {
    category: 'Status',
    commands: [
      {
        name: 'callisto status',
        description: 'System health monitoring',
        usage: 'callisto status',
      },
    ],
  },
];

export function CLIStatus() {
  const [copied, setCopied] = useState<string | null>(null);
  const [expandedCategory, setExpandedCategory] = useState<string | null>('Chat');

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(text);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleDownloadCLI = () => {
    // This would typically trigger a download or installation instructions
    alert(
      'CLI Installation Instructions:\n\n' +
      '1. Navigate to the CLI directory:\n' +
      '   cd cli\n\n' +
      '2. Build the CLI:\n' +
      '   npm run build\n\n' +
      '3. Install globally:\n' +
      '   npm install -g .\n\n' +
      '4. Start using:\n' +
      '   callisto --help'
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="space-y-4"
    >
      <Card className="border-2 border-primary/20 bg-gradient-to-br from-background to-primary/5">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Terminal className="w-5 h-5 text-primary" />
              <div>
                <CardTitle>CallistoAI CLI</CardTitle>
                <CardDescription>Command-line interface for AI-powered CI/CD orchestration</CardDescription>
              </div>
            </div>
            <Badge variant="outline" className="bg-green-500/10 text-green-700 border-green-300">
              Available
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Installation Alert */}
          <Alert className="bg-blue-50 border-blue-200">
            <Terminal className="h-4 w-4 text-blue-600" />
            <AlertDescription className="text-blue-800 ml-3">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-semibold mb-1">Get Started with CallistoAI CLI</p>
                  <p className="text-sm">Install and use the CLI to manage builds, tests, and deployments from your terminal.</p>
                </div>
                <Button
                  size="sm"
                  onClick={handleDownloadCLI}
                  className="ml-4 flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Installation Guide
                </Button>
              </div>
            </AlertDescription>
          </Alert>

          {/* Quick Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="p-3 rounded-lg bg-muted/50 border border-border/50">
              <p className="text-xs text-muted-foreground font-semibold mb-1">Commands</p>
              <p className="text-2xl font-bold text-primary">8</p>
            </div>
            <div className="p-3 rounded-lg bg-muted/50 border border-border/50">
              <p className="text-xs text-muted-foreground font-semibold mb-1">Categories</p>
              <p className="text-2xl font-bold text-primary">8</p>
            </div>
            <div className="p-3 rounded-lg bg-muted/50 border border-border/50">
              <p className="text-xs text-muted-foreground font-semibold mb-1">Status</p>
              <p className="text-2xl font-bold text-green-600">Ready</p>
            </div>
            <div className="p-3 rounded-lg bg-muted/50 border border-border/50">
              <p className="text-xs text-muted-foreground font-semibold mb-1">Version</p>
              <p className="text-2xl font-bold text-primary">1.0.0</p>
            </div>
          </div>

          {/* Commands */}
          <div className="space-y-2">
            <h3 className="font-semibold text-sm">Available Commands</h3>
            <div className="space-y-1 max-h-96 overflow-y-auto">
              {CLI_COMMANDS.map((group) => (
                <div key={group.category} className="border rounded-lg">
                  <button
                    onClick={() => setExpandedCategory(expandedCategory === group.category ? null : group.category)}
                    className="w-full px-3 py-2 flex items-center justify-between hover:bg-muted/50 transition-colors"
                  >
                    <span className="font-semibold text-sm">{group.category}</span>
                    <span className="text-xs text-muted-foreground">{group.commands.length} command(s)</span>
                  </button>

                  {expandedCategory === group.category && (
                    <div className="px-3 py-2 bg-muted/30 border-t space-y-2">
                      {group.commands.map((cmd, idx) => (
                        <div key={idx} className="space-y-1 pb-2 border-b last:border-b-0 last:pb-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-mono bg-black/10 dark:bg-white/10 px-2 py-1 rounded text-primary">
                              {cmd.name}
                            </p>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleCopy(cmd.usage)}
                              className="h-6 w-6 p-0"
                            >
                              {copied === cmd.usage ? (
                                <Check className="w-4 h-4 text-green-600" />
                              ) : (
                                <Copy className="w-4 h-4" />
                              )}
                            </Button>
                          </div>
                          <p className="text-xs text-muted-foreground">{cmd.description}</p>
                          <code className="text-xs bg-black/5 dark:bg-white/5 p-2 rounded block text-mono">
                            {cmd.usage}
                          </code>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Features */}
          <div className="bg-muted/30 rounded-lg p-3 space-y-2 border border-border/50">
            <h4 className="font-semibold text-sm">Key Features</h4>
            <ul className="text-xs text-muted-foreground space-y-1">
              <li>✓ Interactive streaming chat with AI</li>
              <li>✓ WebSocket support for real-time updates</li>
              <li>✓ YAML-based pipeline configuration</li>
              <li>✓ Multi-platform deployment (Cloud Run, GKE, App Engine)</li>
              <li>✓ Project templates and initialization</li>
              <li>✓ Persistent configuration management</li>
              <li>✓ Build, test, and deployment automation</li>
              <li>✓ System health monitoring and status checks</li>
            </ul>
          </div>

          {/* Next Steps */}
          <Alert className="bg-amber-50 border-amber-200">
            <AlertDescription className="text-amber-800 text-sm">
              <p className="font-semibold mb-1">💡 Pro Tip</p>
              <p>Use <code className="bg-amber-100 px-1 rounded text-mono">callisto --help</code> to see all available commands and options</p>
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    </motion.div>
  );
}
