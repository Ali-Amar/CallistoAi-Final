/**
 * Chat Page Demo
 * Showcases the actual Chat UI with animated CI/CD pipeline progression
 */

import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';
import { 
  Bot, 
  User, 
  GitBranch, 
  CheckCircle, 
  Loader2, 
  Terminal,
  Rocket,
  Clock,
  XCircle
} from 'lucide-react';
import { Card, CardContent, CardHeader } from '../ui/card';
import { Badge } from '../ui/badge';
import { ScrollArea } from '../ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';

interface Message {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface PipelineNode {
  id: string;
  type: 'instruction' | 'build' | 'test' | 'deploy' | 'checkpoint';
  label: string;
  status: 'pending' | 'active' | 'completed' | 'failed';
}

const demoScript = [
  { role: 'user' as const, content: 'Build api-service for staging environment', delay: 500 },
  { role: 'assistant' as const, content: 'Analyzing your request...', delay: 1200 },
  { role: 'assistant' as const, content: '🔍 Querying Neo4j for api-service dependencies...', delay: 1500 },
  { role: 'assistant' as const, content: '✅ Found 3 dependencies: Redis, PostgreSQL, Auth-Service', delay: 1800 },
  { role: 'assistant' as const, content: '🚀 Dispatching build task to BuildAgent via Kafka...', delay: 2000 },
  { role: 'assistant' as const, content: '⚙️ BuildAgent: Checking Redis cache for artifacts...', delay: 2200 },
  { role: 'assistant' as const, content: '📦 Cache HIT: Using cached dependencies', delay: 2400 },
  { role: 'assistant' as const, content: '🔨 Jenkins Job #42 triggered successfully', delay: 2600 },
  { role: 'assistant' as const, content: '✨ Build completed successfully! Task ID: task-8f7d9a2e', delay: 3000 },
];

export default function ChatPageDemo() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageIndex, setMessageIndex] = useState(0);
  const [pipelineNodes, setPipelineNodes] = useState<PipelineNode[]>([]);
  const [rightTab, setRightTab] = useState('pipeline');
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    if (messageIndex >= demoScript.length) {
      // Reset after completion
      setTimeout(() => {
        setMessages([]);
        setMessageIndex(0);
        setPipelineNodes([]);
      }, 3000);
      return;
    }

    const currentMessage = demoScript[messageIndex];
    const timer = setTimeout(() => {
      setIsTyping(currentMessage.role === 'assistant');
      
      setTimeout(() => {
        setMessages(prev => [...prev, {
          id: messageIndex,
          role: currentMessage.role,
          content: currentMessage.content,
          timestamp: new Date()
        }]);
        setIsTyping(false);
        setMessageIndex(prev => prev + 1);

        // Update pipeline nodes based on message content
        if (currentMessage.content.includes('Analyzing')) {
          setPipelineNodes([{
            id: 'instruction',
            type: 'instruction',
            label: 'Build api-service',
            status: 'active'
          }]);
        } else if (currentMessage.content.includes('Found 3 dependencies')) {
          setPipelineNodes(prev => [
            { ...prev[0], status: 'completed' },
            { id: 'analyze', type: 'checkpoint', label: 'Dependency Analysis', status: 'active' }
          ]);
        } else if (currentMessage.content.includes('Dispatching build')) {
          setPipelineNodes(prev => [
            ...prev.slice(0, 2).map(n => ({ ...n, status: 'completed' as const })),
            { id: 'build', type: 'build', label: 'Build Task', status: 'active' }
          ]);
        } else if (currentMessage.content.includes('Jenkins Job')) {
          setPipelineNodes(prev => [
            ...prev.slice(0, 3).map(n => ({ ...n, status: 'completed' as const })),
            { id: 'jenkins', type: 'deploy', label: 'Jenkins #42', status: 'active' }
          ]);
        } else if (currentMessage.content.includes('completed successfully')) {
          setPipelineNodes(prev => [
            ...prev.map(n => ({ ...n, status: 'completed' as const })),
            { id: 'success', type: 'checkpoint', label: 'Success', status: 'completed' }
          ]);
        }
      }, currentMessage.role === 'assistant' ? 800 : 0);
    }, currentMessage.delay);

    return () => clearTimeout(timer);
  }, [messageIndex]);

  const getNodeIcon = (node: PipelineNode) => {
    if (node.status === 'completed') return <CheckCircle className="h-4 w-4 text-green-500" />;
    if (node.status === 'active') return <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />;
    if (node.status === 'failed') return <XCircle className="h-4 w-4 text-red-500" />;
    return <Clock className="h-4 w-4 text-gray-400" />;
  };

  const getNodeColor = (node: PipelineNode) => {
    if (node.status === 'completed') return 'border-green-500/50 bg-green-500/10';
    if (node.status === 'active') return 'border-blue-500/50 bg-blue-500/10';
    if (node.status === 'failed') return 'border-red-500/50 bg-red-500/10';
    return 'border-gray-700 bg-gray-800/50';
  };

  return (
    <div className="w-full h-full bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 rounded-lg p-4 flex gap-4">
      {/* Left Panel - Chat Interface */}
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5 }}
        className="flex-1"
      >
        <Card className="h-full bg-slate-900/80 border-slate-800 flex flex-col shadow-xl">
          <CardHeader className="pb-3 border-b border-slate-800">
            <Tabs value="chat" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="chat" className="text-xs">
                  <Terminal className="h-3 w-3 mr-1" />
                  AI Chat
                </TabsTrigger>
                <TabsTrigger value="workflow" className="text-xs" disabled>
                  <Rocket className="h-3 w-3 mr-1" />
                  Workflow
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>
          <CardContent className="flex-1 p-4 overflow-hidden">
            <ScrollArea className="h-full pr-4">
              <div className="space-y-4">
                <AnimatePresence>
                  {messages.map((message, idx) => (
                    <motion.div
                      key={message.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.3 }}
                      className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      {message.role === 'assistant' && (
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center flex-shrink-0">
                          <Bot className="h-4 w-4 text-white" />
                        </div>
                      )}
                      <div className={`
                        max-w-[75%] rounded-lg p-3 
                        ${message.role === 'user' 
                          ? 'bg-blue-600 text-white' 
                          : 'bg-slate-800 text-slate-200 border border-slate-700'}
                      `}>
                        <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                        <p className="text-xs opacity-60 mt-1">
                          {message.timestamp.toLocaleTimeString()}
                        </p>
                      </div>
                      {message.role === 'user' && (
                        <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center flex-shrink-0">
                          <User className="h-4 w-4 text-slate-300" />
                        </div>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>
                
                {isTyping && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex gap-3 justify-start"
                  >
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
                      <Bot className="h-4 w-4 text-white" />
                    </div>
                    <div className="bg-slate-800 rounded-lg p-3 border border-slate-700">
                      <div className="flex gap-1">
                        <motion.div
                          animate={{ opacity: [0.4, 1, 0.4] }}
                          transition={{ duration: 1, repeat: Infinity }}
                          className="w-2 h-2 rounded-full bg-slate-500"
                        />
                        <motion.div
                          animate={{ opacity: [0.4, 1, 0.4] }}
                          transition={{ duration: 1, repeat: Infinity, delay: 0.2 }}
                          className="w-2 h-2 rounded-full bg-slate-500"
                        />
                        <motion.div
                          animate={{ opacity: [0.4, 1, 0.4] }}
                          transition={{ duration: 1, repeat: Infinity, delay: 0.4 }}
                          className="w-2 h-2 rounded-full bg-slate-500"
                        />
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </motion.div>

      {/* Right Panel - Pipeline Visualization */}
      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="w-96 flex-shrink-0"
      >
        <Card className="h-full bg-slate-900/80 border-slate-800 flex flex-col">
          <CardHeader className="pb-2 border-b border-slate-800">
            <Tabs value={rightTab} onValueChange={setRightTab}>
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="pipeline" className="text-xs">
                  <GitBranch className="h-3 w-3 mr-1" />
                  Pipeline
                </TabsTrigger>
                <TabsTrigger value="live" className="text-xs" disabled>
                  <Rocket className="h-3 w-3 mr-1" />
                  Live
                </TabsTrigger>
                <TabsTrigger value="terminal" className="text-xs" disabled>
                  <Terminal className="h-3 w-3 mr-1" />
                  Terminal
                </TabsTrigger>
                <TabsTrigger value="secrets" className="text-xs" disabled>
                  Secrets
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>
          <CardContent className="flex-1 p-4 overflow-hidden">
            <ScrollArea className="h-full">
              <div className="space-y-3">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-white">Pipeline Flow</h3>
                  <Badge variant="outline" className="text-xs">
                    {pipelineNodes.filter(n => n.status === 'completed').length} / {pipelineNodes.length}
                  </Badge>
                </div>

                <AnimatePresence>
                  {pipelineNodes.map((node, idx) => (
                    <motion.div
                      key={node.id}
                      initial={{ opacity: 0, x: -20, scale: 0.9 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ duration: 0.3, delay: idx * 0.1 }}
                    >
                      <div className={`p-3 rounded-lg border-2 ${getNodeColor(node)} transition-all`}>
                        <div className="flex items-center gap-3">
                          <div className="flex-shrink-0">
                            {getNodeIcon(node)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-white truncate">{node.label}</p>
                            <p className="text-xs text-slate-400 capitalize">{node.type}</p>
                          </div>
                          <Badge 
                            variant={
                              node.status === 'completed' ? 'default' :
                              node.status === 'active' ? 'secondary' :
                              node.status === 'failed' ? 'destructive' : 'outline'
                            }
                            className="text-xs"
                          >
                            {node.status}
                          </Badge>
                        </div>

                        {node.status === 'active' && (
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: '100%' }}
                            transition={{ duration: 2, repeat: Infinity }}
                            className="h-1 bg-blue-500 rounded-full mt-2"
                          />
                        )}
                      </div>

                      {idx < pipelineNodes.length - 1 && (
                        <div className="flex justify-center py-1">
                          <motion.div
                            initial={{ height: 0 }}
                            animate={{ height: 20 }}
                            className="w-0.5 bg-gradient-to-b from-slate-600 to-slate-700"
                          />
                        </div>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>

                {pipelineNodes.length === 0 && (
                  <div className="text-center text-slate-500 py-8">
                    <GitBranch className="h-12 w-12 mx-auto mb-3 opacity-30" />
                    <p className="text-sm">Waiting for pipeline activity...</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
