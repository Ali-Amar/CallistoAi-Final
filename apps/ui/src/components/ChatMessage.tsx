import { motion } from 'framer-motion';
import { User, Bot, CheckCircle2, XCircle, AlertCircle, Loader2, GitBranch } from 'lucide-react';
import { Badge } from './ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Neo4jGraph } from './dashboard/Neo4jGraph';
import ReactMarkdown from 'react-markdown';

export interface GraphNode {
  id: string;
  label: string;
  type: string;
  properties?: Record<string, unknown>;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: string;
  properties?: Record<string, unknown>;
}

export interface ChatMessageData {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  metadata?: {
    type?: 'build_request' | 'build_status' | 'error' | 'info' | 'graph' | 'mcp_response';
    taskId?: string;
    status?: string;
    graph?: {
      nodes: GraphNode[];
      edges: GraphEdge[];
      title?: string;
      description?: string;
    };
    tool?: {
      name: string;
      category: string;
      result?: unknown;
    };
  };
  isStreaming?: boolean;
}

interface ChatMessageProps {
  message: ChatMessageData;
}

export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === 'user';
  const isSystem = message.role === 'system';
  
  const getIcon = () => {
    if (isUser) return <User className="h-4 w-4" />;
    if (isSystem) return <AlertCircle className="h-4 w-4" />;
    return <Bot className="h-4 w-4" />;
  };

  const getBackgroundClass = () => {
    if (isUser) return 'bg-primary/10 border-primary/20';
    if (isSystem) return 'bg-accent/10 border-accent/20';
    return 'bg-muted/50 border-muted';
  };

  const getIconBackground = () => {
    if (isUser) return 'bg-primary';
    if (isSystem) return 'bg-accent';
    return 'bg-gradient-primary';
  };

  const getStatusIcon = () => {
    if (message.metadata?.type === 'error') return <XCircle className="h-4 w-4 text-destructive" />;
    if (message.metadata?.type === 'build_status') return <CheckCircle2 className="h-4 w-4 text-success" />;
    if (message.metadata?.type === 'graph') return <GitBranch className="h-4 w-4 text-primary" />;
    return null;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`flex gap-3 p-4 rounded-lg border ${getBackgroundClass()}`}
    >
      {/* Avatar */}
      <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${getIconBackground()} text-white`}>
        {getIcon()}
      </div>

      {/* Message Content */}
      <div className="flex-1 space-y-3">
        {/* Header */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground">
            {isUser ? 'You' : isSystem ? 'System' : 'Callisto AI'}
          </span>
          <span className="text-xs text-muted-foreground">
            {message.timestamp.toLocaleTimeString()}
          </span>
          {message.metadata?.type && (
            <Badge variant="outline" className="text-xs">
              {message.metadata.type}
            </Badge>
          )}
          {getStatusIcon()}
        </div>

        {/* Main Content */}
        <div className="prose prose-sm max-w-none dark:prose-invert">
          {message.isStreaming ? (
            <div className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-sm text-muted-foreground">Thinking...</span>
            </div>
          ) : (
            <div className="text-sm leading-relaxed whitespace-pre-wrap">
              <ReactMarkdown
                components={{
                  // Custom renderers for better formatting
                  code: ({ children, ...props }) => {
                    const match = /language-(\w+)/.exec(props.className || '');
                    return match ? (
                      <pre className="bg-muted p-3 rounded-md overflow-x-auto">
                        <code className="text-xs font-mono" {...props}>
                          {children}
                        </code>
                      </pre>
                    ) : (
                      <code className="px-1.5 py-0.5 bg-muted rounded text-xs font-mono" {...props}>
                        {children}
                      </code>
                    );
                  },
                  a: ({ children, href, ...props }) => (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                      {...props}
                  >
                    {children}
                  </a>
                ),
                }}
              >
                {message.content}
              </ReactMarkdown>
            </div>
          )}
        </div>

        {/* Neo4j Graph Visualization */}
        {message.metadata?.graph && (
          <Card className="border-primary/20 mt-3">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <GitBranch className="h-4 w-4" />
                {message.metadata.graph.title || 'Graph Visualization'}
              </CardTitle>
              {message.metadata.graph.description && (
                <p className="text-xs text-muted-foreground">{message.metadata.graph.description}</p>
              )}
            </CardHeader>
            <CardContent>
              <Neo4jGraph
                nodes={message.metadata.graph.nodes}
                edges={message.metadata.graph.edges}
                isLoading={false}
              />
              <div className="mt-3 text-xs text-muted-foreground flex gap-4">
                <span>{message.metadata.graph.nodes.length} nodes</span>
                <span>{message.metadata.graph.edges.length} edges</span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* MCP Tool Result */}
        {message.metadata?.tool && (
          <Card className="border-accent/20 mt-3 bg-accent/5">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs">
                  {message.metadata.tool.category}
                </Badge>
                <span className="text-xs font-mono">{message.metadata.tool.name}</span>
              </div>
            </CardHeader>
            {message.metadata.tool.result && (
              <CardContent className="pt-2">
                <pre className="text-xs bg-muted p-2 rounded overflow-x-auto max-h-40">
                  {JSON.stringify(message.metadata.tool.result, null, 2)}
                </pre>
              </CardContent>
            )}
          </Card>
        )}

        {/* Task ID Link */}
        {message.metadata?.taskId && (
          <Badge variant="secondary" className="text-xs font-mono">
            Task: {message.metadata.taskId.slice(0, 8)}...
          </Badge>
        )}
      </div>
    </motion.div>
  );
}
