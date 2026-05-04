import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Editor from '@monaco-editor/react';
import { FolderTree, FileCode2, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { apiClient } from '@/api/client';

interface ProjectSummary {
  projectId: string;
  repoUrl: string;
  owner: string;
  repo: string;
  status: string;
  lastCommit?: string;
  branch?: string;
  lastUpdate?: string;
}

interface FileNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  size?: number;
  children?: FileNode[];
}

const languageFromPath = (path: string): string => {
  const lower = path.toLowerCase();
  if (lower.endsWith('.ts')) return 'typescript';
  if (lower.endsWith('.tsx')) return 'typescript';
  if (lower.endsWith('.js')) return 'javascript';
  if (lower.endsWith('.jsx')) return 'javascript';
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.py')) return 'python';
  if (lower.endsWith('.yml') || lower.endsWith('.yaml')) return 'yaml';
  if (lower.endsWith('.md')) return 'markdown';
  if (lower.endsWith('.tf')) return 'hcl';
  if (lower.endsWith('.sh')) return 'shell';
  return 'plaintext';
};

export default function ProjectExplorer() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [tree, setTree] = useState<FileNode[]>([]);
  const [selectedFilePath, setSelectedFilePath] = useState<string>('');
  const [selectedFileContent, setSelectedFileContent] = useState<string>('');
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [loadingTree, setLoadingTree] = useState(false);
  const [loadingFile, setLoadingFile] = useState(false);

  const selectedProject = useMemo(
    () => projects.find((project) => project.projectId === selectedProjectId) || null,
    [projects, selectedProjectId]
  );

  const loadProjects = useCallback(async () => {
    setLoadingProjects(true);
    try {
      const response = await apiClient.get<{ success: boolean; projects: ProjectSummary[] }>('/projects/list');
      const items = response.data.projects || [];
      setProjects(items);
      setSelectedProjectId((currentSelection) => {
        if (currentSelection && items.some((project) => project.projectId === currentSelection)) {
          return currentSelection;
        }

        return items[0]?.projectId || '';
      });
    } finally {
      setLoadingProjects(false);
    }
  }, []);

  const loadTree = async (projectId: string) => {
    if (!projectId) return;
    setLoadingTree(true);
    try {
      const response = await apiClient.get<{ success: boolean; fileTree: FileNode[] }>(`/projects/${projectId}/tree`);
      setTree(response.data.fileTree || []);
      setSelectedFilePath('');
      setSelectedFileContent('');
    } finally {
      setLoadingTree(false);
    }
  };

  const loadFile = async (projectId: string, path: string) => {
    if (!projectId || !path) return;
    setLoadingFile(true);
    try {
      const response = await apiClient.get<{ success: boolean; file: { content: string } }>(
        `/projects/${projectId}/file`,
        { params: { path } }
      );
      setSelectedFilePath(path);
      setSelectedFileContent(response.data.file.content || '');
    } finally {
      setLoadingFile(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  useEffect(() => {
    const refreshInterval = window.setInterval(() => {
      loadProjects();
    }, 3000);

    return () => {
      window.clearInterval(refreshInterval);
    };
  }, [loadProjects]);

  useEffect(() => {
    if (selectedProjectId) {
      loadTree(selectedProjectId);
    }
  }, [selectedProjectId]);

  const renderTree = (nodes: FileNode[], level: number = 0): React.ReactNode => {
    return nodes.map((node) => {
      const key = `${node.path}-${level}`;
      if (node.type === 'directory') {
        return (
          <div key={key}>
            <div className="px-2 py-1 text-xs font-semibold text-muted-foreground" style={{ marginLeft: `${level * 14}px` }}>
              {node.name}
            </div>
            {node.children ? renderTree(node.children, level + 1) : null}
          </div>
        );
      }

      const selected = selectedFilePath === node.path;
      return (
        <button
          key={key}
          className={`w-full text-left px-2 py-1 text-xs rounded hover:bg-muted ${selected ? 'bg-muted' : ''}`}
          style={{ marginLeft: `${level * 14}px` }}
          onClick={() => loadFile(selectedProjectId, node.path)}
        >
          {node.name}
        </button>
      );
    });
  };

  return (
    <div className="p-6 space-y-4 h-screen max-h-screen overflow-hidden flex flex-col">
      <Card className="flex-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FolderTree className="w-5 h-5" />
            Project Explorer
          </CardTitle>
          <CardDescription>
            Browse downloaded projects and generated IaC files in editor mode
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3 items-end">
          <div className="space-y-2">
            <div className="text-sm font-medium">Downloaded Project</div>
            <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
              <SelectTrigger>
                <SelectValue placeholder="Select a project" />
              </SelectTrigger>
              <SelectContent>
                {projects.map((project) => (
                  <SelectItem key={project.projectId} value={project.projectId}>
                    {project.owner}/{project.repo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button variant="outline" onClick={loadProjects} disabled={loadingProjects}>
            <RefreshCw className={`w-4 h-4 mr-2 ${loadingProjects ? 'animate-spin' : ''}`} />
            Reload
          </Button>
        </CardContent>
      </Card>

      {/* 2. Grid container: flex-1 and min-h-0 are CRITICAL for flex layouts */}
      <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-4 flex-1 min-h-0">
        
        {/* FILE TREE CARD */}
        <Card className="flex flex-col min-h-0 overflow-hidden">
          <CardHeader className="flex-none pb-3">
            <CardTitle className="text-base">Files</CardTitle>
            <CardDescription className="truncate">
              {selectedProject ? `${selectedProject.owner}/${selectedProject.repo}` : 'No project selected'}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 min-h-0 p-0 px-1 pb-2">
            <ScrollArea className="h-full pr-2">
              <div className="p-2">
                {loadingTree ? (
                  <div className="text-sm text-muted-foreground px-2">Loading...</div>
                ) : (
                  renderTree(tree)
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        {/* EDITOR CARD */}
        {/* 3. Added flex flex-col and overflow-hidden */}
        <Card className="flex flex-col min-h-0 overflow-hidden">
          <CardHeader className="flex-none pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2 truncate">
                <FileCode2 className="w-4 h-4 shrink-0" />
                <span className="truncate">{selectedFilePath || 'Select a file'}</span>
              </CardTitle>
              <div className="flex items-center gap-2 shrink-0">
                {selectedProject?.branch && <Badge variant="outline">{selectedProject.branch}</Badge>}
                {selectedProject?.lastCommit && <Badge variant="secondary">{selectedProject.lastCommit.slice(0, 8)}</Badge>}
              </div>
            </div>
          </CardHeader>
          
          {/* 4. CardContent now uses flex-1 to fill the remaining card space */}
          <CardContent className="flex-1 min-h-0 p-0 border-t">
            <Editor
              language={languageFromPath(selectedFilePath)}
              value={loadingFile ? '// Loading file...' : selectedFileContent}
              options={{
                readOnly: true,
                minimap: { enabled: false },
                fontSize: 13,
                wordWrap: 'on',
                scrollBeyondLastLine: false,
                automaticLayout: true, // 5. CRITICAL: Tells Monaco to watch for container size changes
                padding: { top: 10 },
              }}
              height="100%"
              theme="vs-dark"
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
