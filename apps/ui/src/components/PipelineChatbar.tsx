import { useState, useRef, useEffect } from 'react';
import { Send, Loader2, AlertCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import axios from 'axios';
import { usePipelines } from '@/hooks/use-pipelines';

interface Message {
  id: string;
  type: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

export function PipelineChatbar() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { fetchPipelineById } = usePipelines();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const extractTaskIdFromText = (text: string): string | null => {
    // Look for UUID pattern
    const uuidRegex = /([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})/gi;
    const match = text.match(uuidRegex);
    return match ? match[0] : null;
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      type: 'user',
      content: inputValue,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsLoading(true);

    try {
      // Check if message contains a task ID
      const taskId = extractTaskIdFromText(inputValue);

      if (taskId) {
        // Fetch pipeline details using MCP
        const pipeline = await fetchPipelineById(taskId);

        if (pipeline) {
          const assistantMessage: Message = {
            id: (Date.now() + 1).toString(),
            type: 'assistant',
            content: `
📋 **Pipeline Details for ${taskId}**

**Service:** ${pipeline.serviceName}
**Environment:** ${pipeline.environment}
**Status:** ${pipeline.status}
**Commit:** ${pipeline.commitHash}
**Duration:** ${pipeline.duration ? `${pipeline.duration}s` : 'N/A'}
**Created:** ${new Date(pipeline.createdAt).toLocaleString()}
**Updated:** ${new Date(pipeline.updatedAt).toLocaleString()}
${pipeline.deployedTo ? `**Deployed To:** ${pipeline.deployedTo}` : ''}
${pipeline.buildUrl ? `**Build URL:** [View Build](${pipeline.buildUrl})` : ''}
${pipeline.errors && pipeline.errors.length > 0 ? `**Errors:** ${pipeline.errors.join(', ')}` : ''}
            `,
            timestamp: new Date(),
          };

          setMessages(prev => [...prev, assistantMessage]);
        } else {
          const errorMessage: Message = {
            id: (Date.now() + 1).toString(),
            type: 'assistant',
            content: `❌ Could not find pipeline with ID: ${taskId}. Please verify the task ID and try again.`,
            timestamp: new Date(),
          };
          setMessages(prev => [...prev, errorMessage]);
        }
      } else {
        // Use LLM for general queries about pipelines
        try {
          const response = await axios.post(`${API_BASE_URL}/mcp/tools/execute`, {
            toolName: 'query_dependency_graph',
            args: {
              query: inputValue,
            },
          });

          const assistantMessage: Message = {
            id: (Date.now() + 1).toString(),
            type: 'assistant',
            content: response.data.result || 'Query executed. Please provide a specific task ID to fetch pipeline details.',
            timestamp: new Date(),
          };

          setMessages(prev => [...prev, assistantMessage]);
        } catch (error) {
          const errorMessage: Message = {
            id: (Date.now() + 1).toString(),
            type: 'assistant',
            content: `⚠️ To fetch pipeline details, please provide a task ID. You can ask: "Show details for [task-id]" or paste a UUID directly.`,
            timestamp: new Date(),
          };

          setMessages(prev => [...prev, errorMessage]);
        }
      }
    } catch (error) {
      console.error('Chat error:', error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'assistant',
        content: '❌ An error occurred. Please try again with a valid task ID.',
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed bottom-0 right-0 w-full md:w-96 z-40">
      {isOpen && (
        <Card className="m-4 border-primary/20 bg-gradient-to-b from-background to-background/80 backdrop-blur-sm">
          <div className="flex items-center justify-between p-4 border-b border-primary/10">
            <div>
              <h3 className="font-semibold text-sm">Pipeline Assistant</h3>
              <p className="text-xs text-muted-foreground">Fetch pipeline details by task ID</p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsOpen(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Messages Container */}
          <div className="h-64 overflow-y-auto p-4 space-y-3 bg-background/50">
            {messages.length === 0 ? (
              <div className="text-center text-sm text-muted-foreground py-8">
                <p>💬 Ask about pipelines</p>
                <p className="text-xs mt-2">Paste a task ID to see details</p>
              </div>
            ) : (
              messages.map(message => (
                <div
                  key={message.id}
                  className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-xs rounded-lg px-3 py-2 text-sm ${
                      message.type === 'user'
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-foreground border border-primary/20'
                    }`}
                  >
                    {message.content}
                  </div>
                </div>
              ))
            )}
            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-muted rounded-lg px-3 py-2 text-sm flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <form onSubmit={handleSendMessage} className="p-4 border-t border-primary/10 space-y-2">
            <div className="flex gap-2">
              <Input
                placeholder="Paste task ID..."
                value={inputValue}
                onChange={e => setInputValue(e.target.value)}
                disabled={isLoading}
                className="text-sm h-9"
              />
              <Button
                type="submit"
                size="sm"
                disabled={isLoading || !inputValue.trim()}
                className="bg-gradient-primary"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              💡 Tip: Paste a UUID or ask about a specific build
            </p>
          </form>
        </Card>
      )}

      {!isOpen && (
        <Button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 rounded-full shadow-lg bg-gradient-primary hover:shadow-glow"
          size="lg"
        >
          💬
        </Button>
      )}
    </div>
  );
}
