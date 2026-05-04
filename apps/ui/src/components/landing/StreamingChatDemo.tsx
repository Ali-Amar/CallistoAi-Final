import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';
import { MessageSquare, Send, Sparkles, Github, Cloud, Settings, Zap, Database, Network, PlayCircle } from 'lucide-react';
import { Card, CardContent } from '../ui/card';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { ScrollArea } from '../ui/scroll-area';
import { Input } from '../ui/input';

interface Message {
  id: number;
  role: 'user' | 'assistant' | 'welcome';
  content: string;
  streaming: boolean;
  timestamp: Date;
}

const conversation = [
  { role: 'user' as const, content: 'Analyze dependencies for auth-service', delay: 1000 },
  { role: 'assistant' as const, content: 'Querying Neo4j graph...', delay: 600 },
  { role: 'assistant' as const, content: 'Found 12 dependencies. auth-service imports: database.ts, logger.ts, config.ts. Used by: api-gateway, user-service. Circular dependency detected with session-manager. Recommendation: Extract shared auth logic.', delay: 1500 }
];

const featureCards = [
  { icon: '🚀', title: 'Build Orchestration', description: 'Trigger builds via natural language', prompt: 'Build api-service for production' },
  { icon: '📊', title: 'Graph Queries', description: 'Visualize Neo4j relationships', prompt: 'Show graph for task-123' },
  { icon: '🔧', title: 'MCP Tools', description: 'Access Jenkins, Kafka, Redis', prompt: 'Query dependencies' }
];

const integrations = [
  { name: 'GitHub', icon: Github }, { name: 'Google Cloud', icon: Cloud },
  { name: 'Jenkins', icon: Settings }, { name: 'Docker', icon: Zap },
  { name: 'Neo4j', icon: Network }, { name: 'Redis', icon: Database }
];

export default function StreamingChatDemo() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentConvIndex, setCurrentConvIndex] = useState(0);
  const [currentChar, setCurrentChar] = useState(0);
  const [showWelcome, setShowWelcome] = useState(true);
  const [carouselIndex, setCarouselIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCarouselIndex((i) => (i + 1) % featureCards.length);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (showWelcome) {
      const timer = setTimeout(() => {
        setShowWelcome(false);
      }, 2500);
      return () => clearTimeout(timer);
    }

    if (currentConvIndex >= conversation.length) {
      const timer = setTimeout(() => {
        setMessages([]);
        setCurrentConvIndex(0);
        setCurrentChar(0);
        setShowWelcome(true);
      }, 3000);
      return () => clearTimeout(timer);
    }

    const current = conversation[currentConvIndex];
    const timer = setTimeout(() => {
      if (current.role === 'user') {
        setMessages(prev => [...prev, {
          id: currentConvIndex,
          role: 'user',
          content: current.content,
          streaming: false,
          timestamp: new Date()
        }]);
        setCurrentConvIndex(prev => prev + 1);
        setCurrentChar(0);
      } else {
        if (currentChar === 0) {
          setMessages(prev => [...prev, {
            id: currentConvIndex,
            role: 'assistant',
            content: '',
            streaming: true,
            timestamp: new Date()
          }]);
        }

        if (currentChar < current.content.length) {
          setTimeout(() => {
            setMessages(prev => prev.map((msg, i) =>
              i === prev.length - 1
                ? { ...msg, content: current.content.substring(0, currentChar + 1) }
                : msg
            ));
            setCurrentChar(prev => prev + 1);
          }, 15);
        } else {
          setMessages(prev => prev.map((msg, i) =>
            i === prev.length - 1 ? { ...msg, streaming: false } : msg
          ));
          setCurrentConvIndex(prev => prev + 1);
          setCurrentChar(0);
        }
      }
    }, current.delay);

    return () => clearTimeout(timer);
  }, [currentConvIndex, currentChar, showWelcome]);

  return (
    <div className="h-full w-full bg-gradient-to-br from-background to-muted/20 p-6">
      <div className="max-w-6xl mx-auto h-full flex flex-col">
        <Card className="flex-1 shadow-xl border border-border flex flex-col overflow-hidden">
          <div className="border-b px-4 py-3 flex items-center justify-between bg-card">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-lg bg-primary/20 flex items-center justify-center">
                <MessageSquare className="h-4 w-4 text-primary" />
              </div>
              <div>
                <div className="text-sm font-semibold text-foreground">Conversational Interface</div>
                <div className="text-xs text-muted-foreground">Project: demo-project • Session Active</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs">
                <Sparkles className="h-3 w-3 mr-1" />
                SSE Streaming
              </Badge>
            </div>
          </div>

          <ScrollArea className="flex-1 p-4">
            <div className="space-y-4 max-w-3xl mx-auto">
              {showWelcome && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 rounded-full bg-gradient-to-br from-primary to-purple-600 flex items-center justify-center">
                      <Sparkles className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-foreground">Good afternoon!</h3>
                      <p className="text-sm text-muted-foreground">How can I help you orchestrate your pipeline today?</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    {featureCards.map((card, i) => (
                      <motion.div
                        key={card.title}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ 
                          opacity: i === carouselIndex ? 1 : 0.5, 
                          scale: i === carouselIndex ? 1 : 0.95 
                        }}
                        transition={{ duration: 0.3 }}
                      >
                        <Card className={`cursor-pointer transition-all border ${
                          i === carouselIndex ? 'border-primary shadow-lg' : 'border-border'
                        }`}>
                          <CardContent className="p-3">
                            <div className="text-2xl mb-2">{card.icon}</div>
                            <div className="text-sm font-semibold text-foreground mb-1">{card.title}</div>
                            <div className="text-xs text-muted-foreground mb-2">{card.description}</div>
                            <div className="bg-muted rounded p-2 text-xs text-muted-foreground font-mono">
                              {card.prompt}
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    ))}
                  </div>

                  <div className="border-t pt-3">
                    <div className="text-xs text-muted-foreground mb-2">Integrated Services</div>
                    <div className="flex flex-wrap gap-2">
                      {integrations.map((integration) => (
                        <Badge key={integration.name} variant="outline" className="gap-1">
                          <integration.icon className="h-3 w-3" />
                          {integration.name}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}

              <AnimatePresence>
                {messages.map((message) => (
                  <motion.div
                    key={message.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="space-y-2"
                  >
                    {message.role === 'user' ? (
                      <div className="flex justify-end">
                        <div className="max-w-[80%] rounded-lg bg-primary/10 border border-primary/20 px-4 py-2">
                          <div className="text-sm text-foreground">{message.content}</div>
                          <div className="text-xs text-muted-foreground mt-1">
                            {message.timestamp.toLocaleTimeString()}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex gap-3">
                        <div className="h-8 w-8 rounded-full bg-gradient-to-br from-primary to-purple-600 flex items-center justify-center flex-shrink-0">
                          <Sparkles className="h-4 w-4 text-white" />
                        </div>
                        <div className="flex-1">
                          <div className="max-w-[90%] rounded-lg bg-card border border-border px-4 py-2">
                            <div className="text-sm text-foreground">
                              {message.content}
                              {message.streaming && (
                                <motion.span
                                  animate={{ opacity: [1, 0, 1] }}
                                  transition={{ duration: 0.8, repeat: Infinity }}
                                  className="inline-block ml-1 w-1 h-4 bg-primary rounded"
                                />
                              )}
                            </div>
                            <div className="text-xs text-muted-foreground mt-1 flex items-center gap-2">
                              <span>{message.timestamp.toLocaleTimeString()}</span>
                              {message.streaming && (
                                <Badge variant="secondary" className="text-xs">
                                  <PlayCircle className="h-2 w-2 mr-1" />
                                  Streaming
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </ScrollArea>

          <div className="border-t p-4 bg-card">
            <div className="max-w-3xl mx-auto flex gap-2">
              <Input
                placeholder="Ask about builds, deployments, dependencies..."
                className="flex-1"
                disabled
              />
              <Button>
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
