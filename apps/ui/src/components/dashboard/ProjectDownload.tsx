import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { apiClient } from "@/api/client";
import axios from "axios";
import {
  Download,
  RefreshCw,
  FolderOpen,
  File,
  GitBranch,
  Calendar,
  Package,
  AlertCircle,
  CheckCircle2,
  Clock,
  ChevronRight,
  ChevronDown,
  GitCommit,
  TrendingUp,
  Globe,
  Key,
  Sparkles,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Link } from "react-router-dom";

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

interface PlatformCredentialField {
  name: string;
  description: string;
  example?: string;
  required: boolean;
}

interface PlatformFormat {
  platform: string;
  authMethod: string;
  urlFormat: string;
  credentialFields: PlatformCredentialField[];
  cloneUrlTemplate: string;
  notes?: string;
}

interface FileNode {
  name: string;
  path: string;
  type: "file" | "directory";
  size?: number;
  children?: FileNode[];
}

interface Project {
  id: string;
  name: string;
  owner: string;
  full_name: string;
  description?: string;
  language?: string;
  branch: string;
  url: string;
  localPath: string;
  lastCommit?: string;
  lastUpdate?: string;
  projectType?: {
    type: string;
    language: string;
  };
}

interface ProjectData {
  success: boolean;
  message: string;
  project: Project;
  fileTree: FileNode[];
  updated?: boolean;
  changes?: string[];
  statistics: {
    totalFiles: number;
    totalDirectories: number;
    changedFiles: number;
  };
}

export function ProjectDownload() {
  const [githubUrl, setGithubUrl] = useState("");
  const [branch, setBranch] = useState("main");
  const [loading, setLoading] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [projectData, setProjectData] = useState<ProjectData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const [dynamicMode, setDynamicMode] = useState(false);
  const [docUrl, setDocUrl] = useState("");
  const [inferredFormat, setInferredFormat] = useState<PlatformFormat | null>(null);
  const [inferring, setInferring] = useState(false);
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [executionTarget, setExecutionTarget] = useState<'local' | 'cloud'>('local');
  const [remoteHost, setRemoteHost] = useState('');
  const [remoteUser, setRemoteUser] = useState('');
  const [remotePort, setRemotePort] = useState('22');
  const [remoteBaseDir, setRemoteBaseDir] = useState('~/callisto-projects');
  const [sshKeyPath, setSshKeyPath] = useState('');
  const { toast } = useToast();

  const handleInferPlatform = async () => {
    if (!docUrl.trim()) return;
    setInferring(true);
    setError(null);
    try {
      const response = await axios.post(`${API_BASE}/download/infer-platform`, { docUrl: docUrl.trim() });
      setInferredFormat(response.data);
      toast({ title: 'Platform Detected', description: `Detected: ${response.data.platform} (${response.data.authMethod})`, duration: 4000 });
    } catch (err: any) {
      setError(err?.response?.data?.error || err.message || 'Failed to infer platform');
    } finally {
      setInferring(false);
    }
  };

  const handleDynamicDownload = async () => {
    if (!githubUrl.trim()) { setError('Repository URL is required'); return; }
    setLoading(true);
    setError(null);
    try {
      const response = await axios.post(`${API_BASE}/download/infer-and-download`, {
        docUrl: docUrl.trim() || undefined,
        repoUrl: githubUrl.trim(),
        branch: branch || 'main',
        credentials,
        executionTarget,
        remoteHost: executionTarget === 'cloud' ? remoteHost.trim() : undefined,
        remoteUser: executionTarget === 'cloud' ? remoteUser.trim() : undefined,
        remotePort: executionTarget === 'cloud' ? Number(remotePort || '22') : undefined,
        remoteBaseDir: executionTarget === 'cloud' ? remoteBaseDir.trim() : undefined,
        sshKeyPath: executionTarget === 'cloud' && sshKeyPath.trim() ? sshKeyPath.trim() : undefined,
      }, { headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` } });
      const result = response.data.download;
      toast({ title: 'Download Complete', description: `${result.repoName} downloaded to ${result.localPath}`, duration: 5000 });
      setProjectData({ success: true, message: result.message, project: { id: result.projectId, name: result.repoName, owner: '', full_name: result.repoName, branch: result.branch, url: githubUrl, localPath: result.localPath }, fileTree: [], statistics: { totalFiles: 0, totalDirectories: 0, changedFiles: 0 } });
    } catch (err: any) {
      setError(err?.response?.data?.error || err.message || 'Download failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!githubUrl.trim()) {
      setError("Please enter a GitHub URL");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await apiClient.post<ProjectData>("/projects/download", {
        githubUrl: githubUrl.trim(),
        branch: branch || "main",
      });

      const data = response.data;
      setProjectData(data);
      setError(null);

      toast({
        title: data.updated ? "Project Updated" : "Project Downloaded",
        description: data.message,
        duration: 5000,
      });
    } catch (err) {
      const errorMessage = err instanceof Error
        ? err.message
        : "Failed to download project";
      setError(errorMessage);
      console.error("Download error:", errorMessage, err);
      toast({
        title: "Download Failed",
        description: errorMessage,
        variant: "destructive",
        duration: 5000,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async () => {
    if (!projectData) return;

    setUpdating(true);
    setError(null);

    try {
      const response = await apiClient.post<ProjectData>(
        `/projects/${projectData.project.id}/update`
      );

      const data = response.data;
      setProjectData(data);
      setError(null);

      toast({
        title: data.updated ? "Project Updated" : "Already Up to Date",
        description: data.updated
          ? `${data.statistics.changedFiles} files changed`
          : "No new changes detected",
        duration: 5000,
      });
    } catch (err) {
      const errorMessage = err instanceof Error
        ? err.message
        : "Failed to update project";
      setError(errorMessage);
      console.error("Update error:", errorMessage, err);
      toast({
        title: "Update Failed",
        description: errorMessage,
        variant: "destructive",
        duration: 5000,
      });
    } finally {
      setUpdating(false);
    }
  };

  const toggleFolder = (path: string) => {
    setExpandedFolders((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(path)) {
        newSet.delete(path);
      } else {
        newSet.add(path);
      }
      return newSet;
    });
  };

  const renderFileTree = (nodes: FileNode[], level: number = 0) => {
    return (
      <div className="space-y-1">
        {nodes.map((node) => (
          <div key={node.path} style={{ marginLeft: `${level * 20}px` }}>
            {node.type === "directory" ? (
              <div>
                <div
                  className="flex items-center gap-2 p-1 hover:bg-muted/50 rounded cursor-pointer"
                  onClick={() => toggleFolder(node.path)}
                >
                  {expandedFolders.has(node.path) ? (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  )}
                  <FolderOpen className="h-4 w-4 text-blue-500" />
                  <span className="text-sm font-medium">{node.name}</span>
                  {node.children && (
                    <span className="text-xs text-muted-foreground">
                      ({node.children.length})
                    </span>
                  )}
                </div>
                <AnimatePresence>
                  {expandedFolders.has(node.path) && node.children && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      {renderFileTree(node.children, level + 1)}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <div className="flex items-center gap-2 p-1 hover:bg-muted/50 rounded">
                <div className="w-4" /> {/* Spacer for alignment */}
                <File className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">{node.name}</span>
                {node.size && (
                  <span className="text-xs text-muted-foreground">
                    ({formatBytes(node.size)})
                  </span>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    );
  };

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
  };

  const formatDate = (dateString?: string): string => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    return date.toLocaleDateString() + " " + date.toLocaleTimeString();
  };

  return (
    <Card className="border-green-500/20 bg-gradient-to-br from-green-500/5 to-transparent">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Package className="h-5 w-5 text-green-500" />
          Project Download
        </CardTitle>
        <CardDescription>
          Download projects from any Git platform. Enable dynamic mode to infer platform and credentials from documentation.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-2">
          <Switch checked={dynamicMode} onCheckedChange={setDynamicMode} id="dynamic-mode" />
          <Label htmlFor="dynamic-mode" className="text-sm flex items-center gap-1">
            <Sparkles className="h-3 w-3 text-yellow-500" />
            Dynamic Platform Detection
          </Label>
        </div>

        {dynamicMode && (
          <div className="space-y-3 p-3 rounded-lg border border-yellow-500/20 bg-yellow-500/5">
            <div className="space-y-1">
              <Label className="text-xs flex items-center gap-1"><Globe className="h-3 w-3" /> Platform Documentation URL</Label>
              <div className="flex gap-2">
                <Input placeholder="https://docs.gitlab.com/ee/user/profile/personal_access_tokens.html" value={docUrl} onChange={(e) => setDocUrl(e.target.value)} className="text-xs" disabled={inferring} />
                <Button size="sm" variant="outline" onClick={handleInferPlatform} disabled={inferring || !docUrl.trim()}>
                  {inferring ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">Paste any platform authentication docs URL. The AI will extract credential format.</p>
            </div>

            {inferredFormat && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="text-xs">{inferredFormat.platform}</Badge>
                  <Badge variant="outline" className="text-xs">{inferredFormat.authMethod}</Badge>
                </div>
                <p className="text-xs text-muted-foreground font-mono">{inferredFormat.urlFormat}</p>
                {inferredFormat.notes && <p className="text-xs text-muted-foreground italic">{inferredFormat.notes}</p>}
                <div className="space-y-2">
                  <Label className="text-xs flex items-center gap-1"><Key className="h-3 w-3" /> Credentials</Label>
                  {inferredFormat.credentialFields.map((field) => (
                    <div key={field.name} className="space-y-1">
                      <Label className="text-xs text-muted-foreground">{field.description}{field.required && ' *'}</Label>
                      <Input type={field.name.includes('password') || field.name.includes('token') || field.name.includes('pat') ? 'password' : 'text'} placeholder={field.example || field.name} value={credentials[field.name] || ''} onChange={(e) => setCredentials(prev => ({ ...prev, [field.name]: e.target.value }))} className="text-xs h-7" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="github-url">{dynamicMode ? 'Repository URL' : 'GitHub URL'}</Label>
            <Input id="github-url" placeholder={dynamicMode ? 'https://dev.azure.com/org/project/_git/repo or https://gitlab.com/user/repo' : 'https://github.com/owner/repo or owner/repo'} defaultValue={dynamicMode ? '' : 'https://github.com/Ibrahim77890/Callisto-POC-demo'} value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} disabled={loading} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="branch">Branch (optional)</Label>
            <Input id="branch" placeholder="main" value={branch} onChange={(e) => setBranch(e.target.value)} disabled={loading} />
          </div>

          {dynamicMode && (
            <div className="space-y-2 rounded-lg border p-3">
              <Label>Download Target</Label>
              <Select value={executionTarget} onValueChange={(value) => setExecutionTarget(value as 'local' | 'cloud')}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="local">Local Machine</SelectItem>
                  <SelectItem value="cloud">Cloud Instance (SSH)</SelectItem>
                </SelectContent>
              </Select>

              {executionTarget === 'cloud' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">
                  <Input placeholder="Remote Host (e.g. ec2-xx.compute.amazonaws.com)" value={remoteHost} onChange={(e) => setRemoteHost(e.target.value)} disabled={loading} />
                  <Input placeholder="Remote User (e.g. ubuntu)" value={remoteUser} onChange={(e) => setRemoteUser(e.target.value)} disabled={loading} />
                  <Input placeholder="SSH Port" value={remotePort} onChange={(e) => setRemotePort(e.target.value)} disabled={loading} />
                  <Input placeholder="Remote Base Directory" value={remoteBaseDir} onChange={(e) => setRemoteBaseDir(e.target.value)} disabled={loading} />
                  <Input placeholder="SSH Key Path (optional)" value={sshKeyPath} onChange={(e) => setSshKeyPath(e.target.value)} disabled={loading} className="md:col-span-2" />
                </div>
              )}
            </div>
          )}

          <div className="flex gap-2">
            <Button onClick={dynamicMode ? handleDynamicDownload : handleDownload} disabled={loading || !githubUrl.trim()} className="flex-1">
              {loading ? (<><RefreshCw className="mr-2 h-4 w-4 animate-spin" />Downloading...</>) : (<><Download className="mr-2 h-4 w-4" />Download Project</>)}
            </Button>

            {projectData && !dynamicMode && (
              <Button onClick={handleUpdate} disabled={updating} variant="outline">
                {updating ? (<><RefreshCw className="mr-2 h-4 w-4 animate-spin" />Updating...</>) : (<><TrendingUp className="mr-2 h-4 w-4" />Update</>)}
              </Button>
            )}

            <Button asChild variant="outline">
              <Link to="/projects">Open Explorer</Link>
            </Button>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Loading State */}
        {loading && !projectData && (
          <div className="space-y-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        )}

        {/* Project Info */}
        {projectData && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="space-y-4"
          >
            {/* Success Message */}
            {projectData.updated !== undefined && (
              <Alert className={projectData.updated ? "border-green-500" : "border-blue-500"}>
                {projectData.updated ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                <AlertTitle>
                  {projectData.updated ? "Project Updated" : "Project Downloaded"}
                </AlertTitle>
                <AlertDescription>
                  {projectData.message}
                  {projectData.changes && projectData.changes.length > 0 && (
                    <div className="mt-2">
                      <span className="font-medium">Changed files:</span>
                      <ul className="list-disc list-inside text-xs mt-1">
                        {projectData.changes.slice(0, 5).map((file, idx) => (
                          <li key={idx}>{file}</li>
                        ))}
                        {projectData.changes.length > 5 && (
                          <li>... and {projectData.changes.length - 5} more</li>
                        )}
                      </ul>
                    </div>
                  )}
                </AlertDescription>
              </Alert>
            )}

            {/* Project Details */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Project Information</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Name:</span>
                    <span className="font-medium">{projectData.project.full_name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Branch:</span>
                    <Badge variant="outline" className="text-xs">
                      <GitBranch className="mr-1 h-3 w-3" />
                      {projectData.project.branch}
                    </Badge>
                  </div>
                  {projectData.project.language && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Language:</span>
                      <Badge variant="secondary" className="text-xs">
                        {projectData.project.language}
                      </Badge>
                    </div>
                  )}
                  {projectData.project.projectType && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Type:</span>
                      <Badge variant="secondary" className="text-xs">
                        {projectData.project.projectType.type}
                      </Badge>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Statistics</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Files:</span>
                    <span className="font-medium">{projectData.statistics.totalFiles}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Directories:</span>
                    <span className="font-medium">
                      {projectData.statistics.totalDirectories}
                    </span>
                  </div>
                  {projectData.statistics.changedFiles > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Changed:</span>
                      <Badge variant="default" className="text-xs">
                        {projectData.statistics.changedFiles} files
                      </Badge>
                    </div>
                  )}
                  {projectData.project.lastUpdate && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        Updated:
                      </span>
                      <span className="text-xs">{formatDate(projectData.project.lastUpdate)}</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Last Commit */}
            {projectData.project.lastCommit && (
              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-center gap-2 text-sm">
                    <GitCommit className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Latest Commit:</span>
                    <code className="text-xs bg-muted px-2 py-1 rounded">
                      {projectData.project.lastCommit.substring(0, 8)}
                    </code>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* File Tree */}
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <FolderOpen className="h-4 w-4" />
                  File Structure
                </CardTitle>
                <CardDescription>
                  Click folders to expand/collapse. Total: {projectData.statistics.totalFiles}{" "}
                  files, {projectData.statistics.totalDirectories} directories
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="border rounded-lg p-4 max-h-96 overflow-y-auto bg-muted/20">
                  {projectData.fileTree.length > 0 ? (
                    renderFileTree(projectData.fileTree)
                  ) : (
                    <p className="text-sm text-muted-foreground">No files found</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </CardContent>
    </Card>
  );
}
