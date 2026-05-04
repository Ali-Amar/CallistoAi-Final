/**
 * WebTerminal Component
 * 
 * Interactive terminal interface for executing CLI commands in the browser.
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Terminal, 
  ChevronRight, 
  Loader2, 
  X,
  Maximize2,
  Minimize2,
  Plug
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface TerminalLine {
  id: string;
  type: 'input' | 'output' | 'error' | 'system';
  content: string;
  timestamp: Date;
}

interface CommandResult {
  commandId: string;
  output: string;
  exitCode: number | null;
  duration: number;
}

interface WebTerminalProps {
  sessionId?: string;
  onSessionCreated?: (sessionId: string) => void;
  className?: string;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api').replace(/\/api\/?$/, '');

export const WebTerminal: React.FC<WebTerminalProps> = ({
  sessionId: initialSessionId,
  onSessionCreated,
  className = ''
}) => {
  const [lines, setLines] = useState<TerminalLine[]>([]);
  const [input, setInput] = useState('');
  const [isExecuting, setIsExecuting] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(initialSessionId || null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [provider, setProvider] = useState<'gcp' | 'aws' | 'azure' | 'other'>('gcp');
  const [providerFields, setProviderFields] = useState<Record<string, string>>({});
  const [connecting, setConnecting] = useState(false);
  
  const terminalRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Available commands for autocomplete
  const availableCommands = [
    'init', 'config', 'chat', 'build', 'test', 
    'deploy', 'pipeline', 'status', 'workflow',
    'help', 'clear'
  ];

  // Initialize session
  useEffect(() => {
    const initSession = async () => {
      if (!sessionId) {
        try {
          const response = await fetch(`${API_BASE}/api/terminal/sessions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
          });
          
          const data = await response.json();
          if (data.success) {
            setSessionId(data.session.id);
            onSessionCreated?.(data.session.id);
            addLine('system', `Session started: ${data.session.id.slice(0, 8)}...`);
            addLine('system', 'Type "help" for available commands');
          }
        } catch (error) {
          addLine('error', 'Failed to create terminal session');
        }
      }
    };

    initSession();
  }, [sessionId, onSessionCreated]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [lines]);

  const addLine = (type: TerminalLine['type'], content: string) => {
    const newLine: TerminalLine = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      type,
      content,
      timestamp: new Date()
    };
    setLines(prev => [...prev, newLine]);
  };

  const executeCommand = async (command: string) => {
    if (!command.trim()) return;

    // Add to history
    setCommandHistory(prev => [...prev, command]);
    setHistoryIndex(-1);

    // Add input line
    addLine('input', `$ ${command}`);

    // Handle local commands
    if (command === 'clear') {
      setLines([]);
      return;
    }

    if (command === 'help') {
      addLine('output', `
╔════════════════════════════════════════════════════════════╗
║                  CALLISTO CLI HELP                         ║
╠════════════════════════════════════════════════════════════╣
║  Available Commands:                                       ║
║                                                            ║
║  init       - Initialize Callisto in your project          ║
║  config     - Manage configuration (get, set, list)        ║
║  chat       - Start AI chat session                        ║
║  build      - Trigger project build                        ║
║  test       - Run tests                                    ║
║  deploy     - Deploy application                           ║
║  pipeline   - Manage pipelines                             ║
║  status     - Show project status                          ║
║  workflow   - Execute complete workflows                   ║
║                                                            ║
║  Local Commands:                                           ║
║  help       - Show this help message                       ║
║  clear      - Clear the terminal                           ║
║                                                            ║
╚════════════════════════════════════════════════════════════╝
      `.trim());
      return;
    }

    if (!sessionId) {
      addLine('error', 'No active session');
      return;
    }

    setIsExecuting(true);

    try {
      const [cmd, ...args] = command.split(' ');
      
      const response = await fetch(`${API_BASE}/api/terminal/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          command: cmd,
          args,
          sessionId
        })
      });

      const data = await response.json();

      if (data.success) {
        const result: CommandResult = data.result;
        
        // Add output lines
        if (result.output) {
          result.output.split('\n').forEach(line => {
            addLine('output', line);
          });
        }

        // Add exit code if non-zero
        if (result.exitCode !== 0 && result.exitCode !== null) {
          addLine('error', `Process exited with code ${result.exitCode}`);
        }

        // Add duration
        addLine('system', `Completed in ${result.duration}ms`);
      } else {
        addLine('error', data.error || 'Command failed');
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      addLine('error', `Error: ${errorMsg}`);
    } finally {
      setIsExecuting(false);
    }
  };

  const connectProvider = async () => {
    if (connecting) return;
    setConnecting(true);
    try {
      const response = await fetch(`${API_BASE}/api/terminal/connect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          credentials: providerFields,
          sessionId,
        }),
      });
      const data = await response.json();
      if (data.success) {
        if (data.sessionId && !sessionId) {
          setSessionId(data.sessionId);
          onSessionCreated?.(data.sessionId);
        }
        addLine('system', `Connected provider context: ${provider}`);
        if (data.result?.output) {
          String(data.result.output).split('\n').forEach((line: string) => {
            if (line.trim().length > 0) {
              addLine('output', line);
            }
          });
        }
      } else {
        addLine('error', data.error || 'Provider connection failed');
      }
    } catch (error) {
      addLine('error', error instanceof Error ? error.message : 'Provider connection failed');
    } finally {
      setConnecting(false);
    }
  };

  const renderProviderFields = () => {
    if (provider === 'aws') {
      return (
        <>
          <Input placeholder="AWS Access Key ID" value={providerFields.accessKeyId || ''} onChange={(e) => setProviderFields((prev) => ({ ...prev, accessKeyId: e.target.value }))} className="h-8 text-xs" />
          <Input placeholder="AWS Secret Access Key" type="password" value={providerFields.secretAccessKey || ''} onChange={(e) => setProviderFields((prev) => ({ ...prev, secretAccessKey: e.target.value }))} className="h-8 text-xs" />
          <Input placeholder="Region (optional)" value={providerFields.region || ''} onChange={(e) => setProviderFields((prev) => ({ ...prev, region: e.target.value }))} className="h-8 text-xs" />
        </>
      );
    }
    if (provider === 'azure') {
      return (
        <>
          <Input placeholder="Tenant ID" value={providerFields.tenantId || ''} onChange={(e) => setProviderFields((prev) => ({ ...prev, tenantId: e.target.value }))} className="h-8 text-xs" />
          <Input placeholder="Client ID" value={providerFields.clientId || ''} onChange={(e) => setProviderFields((prev) => ({ ...prev, clientId: e.target.value }))} className="h-8 text-xs" />
          <Input placeholder="Client Secret" type="password" value={providerFields.clientSecret || ''} onChange={(e) => setProviderFields((prev) => ({ ...prev, clientSecret: e.target.value }))} className="h-8 text-xs" />
        </>
      );
    }
    if (provider === 'gcp') {
      return (
        <>
          <Input placeholder="GCP Project ID" value={providerFields.projectId || ''} onChange={(e) => setProviderFields((prev) => ({ ...prev, projectId: e.target.value }))} className="h-8 text-xs" />
          <Input placeholder="Region (optional)" value={providerFields.region || ''} onChange={(e) => setProviderFields((prev) => ({ ...prev, region: e.target.value }))} className="h-8 text-xs" />
          <Input placeholder="Zone (optional)" value={providerFields.zone || ''} onChange={(e) => setProviderFields((prev) => ({ ...prev, zone: e.target.value }))} className="h-8 text-xs" />
        </>
      );
    }
    return (
      <Input placeholder="KEY=VALUE pairs are loaded from saved credentials/secrets" value={providerFields.context || ''} onChange={(e) => setProviderFields((prev) => ({ ...prev, context: e.target.value }))} className="h-8 text-xs" />
    );
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !isExecuting) {
      executeCommand(input);
      setInput('');
      setShowSuggestions(false);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (commandHistory.length > 0) {
        const newIndex = historyIndex < commandHistory.length - 1 
          ? historyIndex + 1 
          : historyIndex;
        setHistoryIndex(newIndex);
        setInput(commandHistory[commandHistory.length - 1 - newIndex] || '');
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex > 0) {
        const newIndex = historyIndex - 1;
        setHistoryIndex(newIndex);
        setInput(commandHistory[commandHistory.length - 1 - newIndex] || '');
      } else if (historyIndex === 0) {
        setHistoryIndex(-1);
        setInput('');
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      if (suggestions.length === 1) {
        setInput(suggestions[0]);
        setShowSuggestions(false);
      }
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInput(value);

    // Update suggestions
    if (value) {
      const matches = availableCommands.filter(cmd => 
        cmd.startsWith(value.toLowerCase())
      );
      setSuggestions(matches);
      setShowSuggestions(matches.length > 0 && matches[0] !== value);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  };

  const getLineColor = (type: TerminalLine['type']) => {
    switch (type) {
      case 'input': return 'text-green-400';
      case 'output': return 'text-gray-300';
      case 'error': return 'text-red-400';
      case 'system': return 'text-blue-400';
      default: return 'text-gray-300';
    }
  };

  return (
    <motion.div
      className={`bg-gray-900 rounded-lg border border-gray-700 overflow-hidden ${className}`}
      animate={{ height: isExpanded ? '500px' : '300px' }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-800 border-b border-gray-700">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-green-400" />
          <span className="text-sm font-medium text-gray-300">Callisto Terminal</span>
          {sessionId && (
            <span className="text-xs text-gray-500">
              {sessionId.slice(0, 8)}...
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1 text-gray-400 hover:text-white transition-colors"
          >
            {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div className="px-3 py-2 bg-gray-850 border-b border-gray-700">
        <div className="grid grid-cols-1 lg:grid-cols-[150px_1fr_auto] gap-2">
          <Select value={provider} onValueChange={(value) => setProvider(value as 'gcp' | 'aws' | 'azure' | 'other')}>
            <SelectTrigger className="h-8 text-xs bg-gray-800 border-gray-700 text-gray-200">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="gcp">GCP</SelectItem>
              <SelectItem value="aws">AWS</SelectItem>
              <SelectItem value="azure">Azure</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">{renderProviderFields()}</div>
          <Button size="sm" onClick={connectProvider} disabled={connecting} className="h-8">
            {connecting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plug className="w-3 h-3 mr-1" />}
            Connect
          </Button>
        </div>
      </div>

      <div 
        ref={terminalRef}
        className="h-[calc(100%-132px)] overflow-y-auto p-4 font-mono text-sm"
        onClick={() => inputRef.current?.focus()}
      >
        <AnimatePresence>
          {lines.map((line) => (
            <motion.div
              key={line.id}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              className={`${getLineColor(line.type)} whitespace-pre-wrap break-all`}
            >
              {line.content}
            </motion.div>
          ))}
        </AnimatePresence>
        
        {isExecuting && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center gap-2 text-yellow-400"
          >
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Executing...</span>
          </motion.div>
        )}
      </div>

      {/* Input Area */}
      <div className="relative px-4 py-2 bg-gray-800 border-t border-gray-700">
        {/* Suggestions */}
        <AnimatePresence>
          {showSuggestions && suggestions.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 5 }}
              className="absolute bottom-full left-4 right-4 mb-1 bg-gray-800 border border-gray-600 rounded-md overflow-hidden"
            >
              {suggestions.map((suggestion, i) => (
                <button
                  key={suggestion}
                  onClick={() => {
                    setInput(suggestion);
                    setShowSuggestions(false);
                    inputRef.current?.focus();
                  }}
                  className={`w-full px-3 py-1.5 text-left text-sm font-mono hover:bg-gray-700 ${
                    i === 0 ? 'bg-gray-700/50' : ''
                  }`}
                >
                  <span className="text-green-400">{suggestion}</span>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-center gap-2">
          <ChevronRight className="w-4 h-4 text-green-400" />
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            disabled={isExecuting}
            placeholder="Enter command..."
            className="flex-1 bg-transparent text-gray-300 font-mono text-sm outline-none placeholder-gray-600"
            autoFocus
          />
          {input && (
            <button
              onClick={() => setInput('')}
              className="text-gray-500 hover:text-gray-300"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
};

export default WebTerminal;
