import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Zap,
  BookOpen,
  Send,
  BarChart3,
  Search,
  Copy,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import { useMCPTools } from '@/hooks/use-mcp-tools';
import { useToast } from '@/hooks/use-toast';
import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

interface MCPExecutionLog {
  id: string;
  toolName: string;
  sessionId?: string;
  status: 'success' | 'failed';
  argKeys: string[];
  durationMs: number;
  error?: string;
  createdAt: string;
}

const categoryIcons: Record<string, React.ReactNode> = {
  jenkins: <Zap className="h-5 w-5" />,
  neo4j: <BookOpen className="h-5 w-5" />,
  kafka: <Send className="h-5 w-5" />,
  redis: <BarChart3 className="h-5 w-5" />,
};

const categoryColors: Record<string, string> = {
  jenkins: 'bg-red-500/10 text-red-700 border-red-200',
  neo4j: 'bg-blue-500/10 text-blue-700 border-blue-200',
  kafka: 'bg-orange-500/10 text-orange-700 border-orange-200',
  redis: 'bg-green-500/10 text-green-700 border-green-200',
};

export default function MCPToolkit() {
  const { tools, stats, categoryBreakdown, isLoading, error, toolsByCategory } = useMCPTools();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [sessionFilter, setSessionFilter] = useState('');
  const [logsLoading, setLogsLoading] = useState(false);
  const [executionLogs, setExecutionLogs] = useState<MCPExecutionLog[]>([]);
  const { toast } = useToast();

  const filteredTools = tools.filter(
    tool =>
      (tool.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tool.description.toLowerCase().includes(searchQuery.toLowerCase())) &&
      (!selectedCategory || tool.category === selectedCategory)
  );

  const handleCopyToolName = (toolName: string) => {
    navigator.clipboard.writeText(toolName);
    toast({
      title: 'Copied!',
      description: `Tool name "${toolName}" copied to clipboard`,
    });
  };

  const fetchExecutionLogs = async () => {
    try {
      setLogsLoading(true);
      const response = await axios.get(`${API_BASE_URL}/mcp/logs`, {
        params: {
          limit: 120,
          sessionId: sessionFilter.trim() || undefined,
        },
      });

      setExecutionLogs(Array.isArray(response.data?.logs) ? response.data.logs : []);
    } catch {
      setExecutionLogs([]);
    } finally {
      setLogsLoading(false);
    }
  };

  useEffect(() => {
    fetchExecutionLogs();
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background to-muted/20 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Loading MCP Tools...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background to-muted/20 p-6">
        <Card className="border-red-200 bg-red-50">
          <CardHeader>
            <CardTitle className="text-red-700">Error Loading MCP Tools</CardTitle>
            <CardDescription className="text-red-600">{error.message}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => window.location.reload()}>Retry</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted/20">
      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="mb-8">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-purple-600 bg-clip-text text-transparent mb-2">
              MCP Toolkit
            </h1>
            <p className="text-muted-foreground text-lg">
              Comprehensive overview of all available Model Context Protocol tools
            </p>
          </div>
        </motion.div>

        {/* Stats Grid */}
        {stats && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="grid grid-cols-1 md:grid-cols-5 gap-4"
          >
            <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
              <CardContent className="pt-6">
                <div className="text-center">
                  <p className="text-3xl font-bold text-primary">{stats.totalTools}</p>
                  <p className="text-sm text-muted-foreground mt-2">Total Tools</p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-red-500/20 bg-gradient-to-br from-red-500/5 to-transparent">
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="flex justify-center mb-2">
                    <Zap className="h-5 w-5 text-red-600" />
                  </div>
                  <p className="text-3xl font-bold text-red-600">{stats.jenkins}</p>
                  <p className="text-sm text-muted-foreground mt-2">Jenkins Tools</p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-blue-500/20 bg-gradient-to-br from-blue-500/5 to-transparent">
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="flex justify-center mb-2">
                    <BookOpen className="h-5 w-5 text-blue-600" />
                  </div>
                  <p className="text-3xl font-bold text-blue-600">{stats.neo4j}</p>
                  <p className="text-sm text-muted-foreground mt-2">Neo4j Tools</p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-orange-500/20 bg-gradient-to-br from-orange-500/5 to-transparent">
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="flex justify-center mb-2">
                    <Send className="h-5 w-5 text-orange-600" />
                  </div>
                  <p className="text-3xl font-bold text-orange-600">{stats.kafka}</p>
                  <p className="text-sm text-muted-foreground mt-2">Kafka Tools</p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-green-500/20 bg-gradient-to-br from-green-500/5 to-transparent">
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="flex justify-center mb-2">
                    <BarChart3 className="h-5 w-5 text-green-600" />
                  </div>
                  <p className="text-3xl font-bold text-green-600">{stats.redis}</p>
                  <p className="text-sm text-muted-foreground mt-2">Redis Tools</p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Search and Filter */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="space-y-4"
        >
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Search & Filter</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="relative">
                <Search className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
                <Input
                  placeholder="Search tools by name or description..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant={selectedCategory === null ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedCategory(null)}
                >
                  All Categories
                </Button>
                {Object.entries(categoryIcons).map(([category, icon]) => (
                  <Button
                    key={category}
                    variant={selectedCategory === category ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setSelectedCategory(category)}
                    className="capitalize gap-2"
                  >
                    {icon}
                    {category}
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Tools Display */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
        >
          <Tabs defaultValue="all" className="w-full">
            <TabsList className="grid w-full grid-cols-6 mb-6">
              <TabsTrigger value="all">
                All <span className="ml-2 text-xs font-semibold">{filteredTools.length}</span>
              </TabsTrigger>
              <TabsTrigger value="jenkins">
                Jenkins <span className="ml-2 text-xs font-semibold">{toolsByCategory('jenkins').length}</span>
              </TabsTrigger>
              <TabsTrigger value="neo4j">
                Neo4j <span className="ml-2 text-xs font-semibold">{toolsByCategory('neo4j').length}</span>
              </TabsTrigger>
              <TabsTrigger value="kafka">
                Kafka <span className="ml-2 text-xs font-semibold">{toolsByCategory('kafka').length}</span>
              </TabsTrigger>
              <TabsTrigger value="redis">
                Redis <span className="ml-2 text-xs font-semibold">{toolsByCategory('redis').length}</span>
              </TabsTrigger>
              <TabsTrigger value="logs">
                Logs <span className="ml-2 text-xs font-semibold">{executionLogs.length}</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="all" className="space-y-4">
              {filteredTools.length === 0 ? (
                <Card>
                  <CardContent className="pt-6 text-center py-12">
                    <p className="text-muted-foreground">No tools found matching your search</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4">
                  {filteredTools.map((tool, index) => (
                    <motion.div
                      key={tool.name}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, delay: index * 0.05 }}
                    >
                      <Card className={`border-l-4 ${categoryColors[tool.category]}`}>
                        <CardContent className="pt-6">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1">
                              <div className="flex items-center gap-3 mb-2">
                                {categoryIcons[tool.category]}
                                <code className="text-sm font-semibold bg-muted px-2 py-1 rounded">
                                  {tool.name}
                                </code>
                                <Badge variant="secondary" className="capitalize">
                                  {tool.category}
                                </Badge>
                              </div>
                              <p className="text-sm text-muted-foreground">{tool.description}</p>
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleCopyToolName(tool.name)}
                              className="shrink-0"
                            >
                              <Copy className="h-4 w-4" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              )}
            </TabsContent>

            {['jenkins', 'neo4j', 'kafka', 'redis'].map(category => (
              <TabsContent key={category} value={category} className="space-y-4">
                {toolsByCategory(category).length === 0 ? (
                  <Card>
                    <CardContent className="pt-6 text-center py-12">
                      <p className="text-muted-foreground">No tools in this category</p>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid gap-4">
                    {toolsByCategory(category).map((tool, index) => (
                      <motion.div
                        key={tool.name}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.3, delay: index * 0.05 }}
                      >
                        <Card className={`border-l-4 ${categoryColors[tool.category]}`}>
                          <CardContent className="pt-6">
                            <div className="flex items-start justify-between gap-4">
                              <div className="flex-1">
                                <div className="flex items-center gap-3 mb-2">
                                  {categoryIcons[tool.category]}
                                  <code className="text-sm font-semibold bg-muted px-2 py-1 rounded">
                                    {tool.name}
                                  </code>
                                </div>
                                <p className="text-sm text-muted-foreground">{tool.description}</p>
                              </div>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleCopyToolName(tool.name)}
                                className="shrink-0"
                              >
                                <Copy className="h-4 w-4" />
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    ))}
                  </div>
                )}
              </TabsContent>
            ))}

            <TabsContent value="logs" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">MCP Tool Execution Logs</CardTitle>
                  <CardDescription>Filter by chat session id to inspect tool calls for a specific conversation.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex gap-2">
                    <Input
                      placeholder="Optional sessionId (e.g. anonymous-default-project-...)"
                      value={sessionFilter}
                      onChange={(event) => setSessionFilter(event.target.value)}
                    />
                    <Button onClick={fetchExecutionLogs} disabled={logsLoading}>
                      {logsLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Refresh'}
                    </Button>
                  </div>

                  <div className="space-y-2 max-h-[500px] overflow-auto">
                    {executionLogs.length === 0 && !logsLoading && (
                      <p className="text-sm text-muted-foreground">No MCP tool calls recorded for this filter.</p>
                    )}

                    {executionLogs.map((entry) => (
                      <div key={entry.id} className="rounded-md border border-border/70 p-3 bg-muted/20">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <code className="text-xs font-semibold">{entry.toolName}</code>
                          <Badge variant={entry.status === 'success' ? 'default' : 'destructive'}>
                            {entry.status}
                          </Badge>
                        </div>
                        <div className="text-xs text-muted-foreground space-y-1">
                          <p>{`session: ${entry.sessionId || 'n/a'}`}</p>
                          <p>{`args: ${entry.argKeys.join(', ') || 'none'}`}</p>
                          <p>{`duration: ${entry.durationMs}ms`}</p>
                          <p>{`time: ${new Date(entry.createdAt).toLocaleString()}`}</p>
                          {entry.error && <p className="text-destructive">{entry.error}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </motion.div>

        {/* Category Breakdown */}
        {categoryBreakdown && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.4 }}
          >
            <Card>
              <CardHeader>
                <CardTitle>Category Breakdown</CardTitle>
                <CardDescription>Distribution of tools across categories</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                  {Object.entries(categoryBreakdown).map(([category, data]) => (
                    <div key={category} className="space-y-3">
                      <div className="capitalize font-semibold flex items-center gap-2">
                        {categoryIcons[category]}
                        {category}
                      </div>
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">{data.count} tools</span>
                          <span className="font-semibold">{data.percentage}%</span>
                        </div>
                        <div className="w-full bg-muted rounded-full h-2">
                          <div
                            className={`h-full rounded-full ${categoryColors[category].split(' ')[0]}`}
                            style={{ width: `${data.percentage}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Documentation Links */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.5 }}
          className="bg-blue-50 border border-blue-200 rounded-lg p-6"
        >
          <h3 className="font-semibold text-blue-900 mb-3 flex items-center gap-2">
            <ExternalLink className="h-4 w-4" />
            Learn More
          </h3>
          <p className="text-sm text-blue-800 mb-4">
            Discover how to use these tools with the CallistoAI agent system for intelligent CI/CD orchestration.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <a href="/docs/mcp" target="_blank" rel="noopener noreferrer">
                MCP Documentation
              </a>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a href="/user-guide" target="_blank" rel="noopener noreferrer">
                User Guide
              </a>
            </Button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
