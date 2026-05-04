import { motion } from "framer-motion";
import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Activity, PlayCircle, Clock, Rocket, Loader2, RefreshCw, GitBranch, Package, ExternalLink } from "lucide-react";
import { usePipelines } from "@/hooks/use-pipelines";
import { PipelineChatbar } from "@/components/PipelineChatbar";
import { useToast } from "@/hooks/use-toast";

export default function Deployments() {
  const { pipelines, stats, isLoading, error, refetch } = usePipelines();
  const { toast } = useToast();

  useEffect(() => {
    if (error) {
      toast({
        title: "Error",
        description: "Failed to load pipelines",
        variant: "destructive",
      });
    }
  }, [error, toast]);

  const getStatusColor = (status: string) => {
    switch (status?.toUpperCase()) {
      case 'SUCCESS':
        return 'bg-success text-success-foreground shadow-glow';
      case 'FAILED':
        return 'bg-destructive text-destructive-foreground';
      case 'RUNNING':
        return 'bg-primary text-primary-foreground animate-pulse';
      case 'PENDING':
        return 'bg-yellow-600 text-white';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  const formatDuration = (seconds?: number) => {
    if (!seconds) return '-';
    if (seconds < 60) return `${seconds}s`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
    return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString();
  };

  // Group pipelines by project/service
  const projectGroupedPipelines = useMemo(() => {
    const grouped = new Map<string, typeof pipelines>();
    pipelines.forEach((pipeline) => {
      const projectName = pipeline.serviceName;
      if (!grouped.has(projectName)) {
        grouped.set(projectName, []);
      }
      grouped.get(projectName)!.push(pipeline);
    });
    return Array.from(grouped.entries());
  }, [pipelines]);

  // Mock Neo4j graph data for each project
  const getProjectGraphData = (serviceName: string) => {
    // Create project-specific dependency graph
    const nodes = [
      { id: `${serviceName}-src`, label: 'Source Code', type: 'Source' },
      { id: `${serviceName}-vcs`, label: 'Git Repository', type: 'Repository' },
      { id: `${serviceName}-build`, label: 'Build Pipeline', type: 'Build' },
      { id: `${serviceName}-compile`, label: 'Compile', type: 'Process' },
      { id: `${serviceName}-unit`, label: 'Unit Tests', type: 'Test' },
      { id: `${serviceName}-lint`, label: 'Code Analysis', type: 'Analysis' },
      { id: `${serviceName}-artifact`, label: 'Build Artifacts', type: 'Artifact' },
      { id: `${serviceName}-docker`, label: 'Docker Image', type: 'Container' },
      { id: `${serviceName}-registry`, label: 'Container Registry', type: 'Registry' },
    ];

    const edges = [
      { id: `${serviceName}-e1`, source: `${serviceName}-src`, target: `${serviceName}-vcs`, type: 'PUSHED_TO' },
      { id: `${serviceName}-e2`, source: `${serviceName}-vcs`, target: `${serviceName}-build`, type: 'TRIGGERS' },
      { id: `${serviceName}-e3`, source: `${serviceName}-build`, target: `${serviceName}-compile`, type: 'RUNS' },
      { id: `${serviceName}-e4`, source: `${serviceName}-compile`, target: `${serviceName}-unit`, type: 'RUNS' },
      { id: `${serviceName}-e5`, source: `${serviceName}-compile`, target: `${serviceName}-lint`, type: 'RUNS' },
      { id: `${serviceName}-e6`, source: `${serviceName}-unit`, target: `${serviceName}-artifact`, type: 'PRODUCES' },
      { id: `${serviceName}-e7`, source: `${serviceName}-lint`, target: `${serviceName}-artifact`, type: 'PRODUCES' },
      { id: `${serviceName}-e8`, source: `${serviceName}-artifact`, target: `${serviceName}-docker`, type: 'BUILDS' },
      { id: `${serviceName}-e9`, source: `${serviceName}-docker`, target: `${serviceName}-registry`, type: 'PUSHES_TO' },
    ];

    return { nodes, edges };
  };

  return (
    <div className="min-h-screen bg-gradient-dark-bg">
      <div className="p-6 space-y-8 max-w-7xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex items-center justify-between"
        >
          <div className="flex items-center gap-4">
            <motion.div
              className="w-12 h-12 rounded-xl bg-gradient-primary flex items-center justify-center shadow-glow"
              animate={{ scale: [1, 1.1, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              <Rocket className="w-6 h-6 text-white" />
            </motion.div>
            <div>
              <h1 className="text-3xl font-bold bg-gradient-primary bg-clip-text text-transparent">
                Project Deployments
              </h1>
              <p className="text-muted-foreground">
                View all projects currently in build pipeline with dependency graphs
              </p>
            </div>
          </div>
          <motion.div
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="flex gap-2"
          >
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isLoading}
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button className="bg-gradient-primary shadow-glow">
              <PlayCircle className="h-4 w-4 mr-2" />
              New Build
            </Button>
          </motion.div>
        </motion.div>

        {/* Overview Stats */}
        {stats && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="grid grid-cols-1 md:grid-cols-4 gap-4"
          >
            <Card className="border-primary/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Total Builds</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{stats.totalBuilds}</p>
              </CardContent>
            </Card>
            <Card className="border-success/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Success Rate</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-success">{stats.successRate}%</p>
              </CardContent>
            </Card>
            <Card className="border-accent/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Projects</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-accent">{projectGroupedPipelines.length}</p>
              </CardContent>
            </Card>
            <Card className="border-primary/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Avg Duration</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{formatDuration(stats.avgDuration)}</p>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Project Build Cards */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="space-y-6"
        >
          {isLoading && projectGroupedPipelines.length === 0 ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : projectGroupedPipelines.length === 0 ? (
            <Card className="p-8 text-center border-primary/20">
              <p className="text-muted-foreground">No projects in build pipeline. Push a new build to get started!</p>
            </Card>
          ) : (
            projectGroupedPipelines.map(([serviceName, serviceBuilds], projectIndex) => {
              const latestBuild = serviceBuilds[0];
              const graphData = getProjectGraphData(serviceName);
              const buildCount = serviceBuilds.length;
              const successCount = serviceBuilds.filter(b => b.status === 'SUCCESS').length;
              const successRate = buildCount > 0 ? Math.round((successCount / buildCount) * 100) : 0;

              return (
                <motion.div
                  key={serviceName}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.1 + projectIndex * 0.05 }}
                >
                  {/* Project Card with Pipeline Graph Nodes */}
                  <Card className="border-primary/20 overflow-hidden">
                    <CardHeader className="bg-gradient-to-r from-primary/5 to-accent/5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-lg bg-gradient-primary/20 flex items-center justify-center">
                            <Package className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <CardTitle className="text-xl flex items-center gap-2">
                              {serviceName}
                              <Badge className={getStatusColor(latestBuild?.status || 'PENDING')}>
                                {latestBuild?.status || 'PENDING'}
                              </Badge>
                              {latestBuild?.status === 'SUCCESS' && latestBuild?.buildUrl && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-6 px-2 text-xs gap-1"
                                  onClick={() => window.open(latestBuild.buildUrl, '_blank')}
                                  title="Open in Jenkins"
                                >
                                  <ExternalLink className="h-3 w-3" />
                                  Jenkins
                                </Button>
                              )}
                            </CardTitle>
                            <CardDescription className="text-xs mt-1">
                              Task ID: {latestBuild?.taskId?.slice(0, 36) || 'N/A'}
                            </CardDescription>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm text-muted-foreground">Success Rate</p>
                          <p className="text-2xl font-bold text-success">{successRate}%</p>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-6 space-y-6">
                      {/* Pipeline Details */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                          <p className="text-sm text-muted-foreground mb-1">Environment</p>
                          <Badge variant="secondary" className="bg-blue-500/20">
                            {latestBuild?.environment || 'N/A'}
                          </Badge>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground mb-1">Latest Duration</p>
                          <p className="text-lg font-semibold">{formatDuration(latestBuild?.duration)}</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground mb-1">Commit Hash</p>
                          <p className="text-sm font-mono">{latestBuild?.commitHash?.slice(0, 8) || 'N/A'}</p>
                        </div>
                      </div>

                      {/* Graph Nodes Built */}
                      <div className="border-t pt-4">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="text-sm font-semibold flex items-center gap-2">
                            <GitBranch className="h-4 w-4" />
                            Pipeline Graph Nodes
                          </h4>
                          <Badge variant="outline">{graphData.nodes.length} nodes</Badge>
                        </div>
                        
                        {/* Compact Node List */}
                        <div className="space-y-2 max-h-40 overflow-y-auto">
                          {graphData.nodes.slice(0, 5).map((node) => (
                            <div
                              key={node.id}
                              className="flex items-center justify-between p-2 rounded-md bg-muted/50 text-xs"
                            >
                              <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-primary" />
                                <span className="font-medium">{node.label}</span>
                              </div>
                              <Badge variant="outline" className="text-xs">
                                {node.type}
                              </Badge>
                            </div>
                          ))}
                          {graphData.nodes.length > 5 && (
                            <p className="text-xs text-muted-foreground text-center py-1">
                              +{graphData.nodes.length - 5} more nodes
                            </p>
                          )}
                        </div>

                        {/* Relationships Built */}
                        <div className="mt-4">
                          <p className="text-xs text-muted-foreground mb-2">Pipeline Relationships ({graphData.edges.length})</p>
                          <div className="space-y-1">
                            {graphData.edges.slice(0, 3).map((edge) => (
                              <div key={edge.id} className="text-xs text-muted-foreground flex items-center gap-1">
                                <span>→</span>
                                <span className="font-mono">{edge.type}</span>
                              </div>
                            ))}
                            {graphData.edges.length > 3 && (
                              <p className="text-xs text-muted-foreground">
                                +{graphData.edges.length - 3} more relationships
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Build History Indicator */}
                        <div className="mt-4 pt-4 border-t">
                          <p className="text-xs text-muted-foreground mb-2">Recent Build History ({buildCount})</p>
                          <div className="flex gap-1">
                            {serviceBuilds.slice(0, 10).map((build, idx) => (
                              <div
                                key={idx}
                                className={`w-8 h-2 rounded-sm cursor-pointer transition-all hover:scale-125 ${
                                  build.status === 'SUCCESS'
                                    ? 'bg-success'
                                    : build.status === 'FAILED'
                                      ? 'bg-destructive'
                                      : 'bg-yellow-500'
                                }`}
                                title={`${build.status} - ${formatDate(build.createdAt)}`}
                                onClick={() => {
                                  if (build.status === 'SUCCESS' && build.buildUrl) {
                                    window.open(build.buildUrl, '_blank');
                                  }
                                }}
                              />
                            ))}
                          </div>
                          
                          {/* Recent Successful Builds with Jenkins Links */}
                          <div className="mt-3 space-y-2">
                            {serviceBuilds
                              .filter(build => build.status === 'SUCCESS')
                              .slice(0, 3)
                              .map((build, idx) => (
                                <div
                                  key={idx}
                                  className="flex items-center justify-between p-2 rounded-md bg-success/5 border border-success/20"
                                >
                                  <div className="flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full bg-success" />
                                    <span className="text-xs font-medium">
                                      Build #{idx + 1}
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                      {formatDate(build.createdAt)}
                                    </span>
                                  </div>
                                  {build.buildUrl && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-6 px-2 text-xs gap-1"
                                      onClick={() => window.open(build.buildUrl, '_blank')}
                                    >
                                      <ExternalLink className="h-3 w-3" />
                                      View
                                    </Button>
                                  )}
                                </div>
                              ))}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })
          )}
        </motion.div>
      </div>

      {/* Chat Bar */}
      <PipelineChatbar />
    </div>
  );
}
