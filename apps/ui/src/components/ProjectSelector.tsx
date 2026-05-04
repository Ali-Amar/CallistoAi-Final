import { useState } from 'react';
import { Download, Folder } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useLockProject } from '@/hooks/use-chat-history';
import { toast } from '@/hooks/use-toast';

interface ProjectSelectorProps {
  sessionId: string;
  projects?: Array<{ projectId: string; repo: string; owner: string; lastUpdate?: string }>;
  onProjectSelected?: (projectId: string) => void;
  onDownloadClick?: () => void;
}

export function ProjectSelector({
  sessionId,
  projects = [],
  onProjectSelected,
  onDownloadClick,
}: ProjectSelectorProps) {
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  const { mutate: lockProject, isPending } = useLockProject();

  const handleSelectProject = (projectId: string) => {
    setSelectedProject(projectId);
  };

  const handleLockProject = () => {
    if (!selectedProject) {
      toast({
        title: 'Select a project',
        description: 'Please select a project before locking',
        variant: 'destructive',
      });
      return;
    }

    lockProject(
      { sessionId, projectId: selectedProject },
      {
        onSuccess: () => {
          toast({
            title: 'Project locked',
            description: `${selectedProject} is now locked to this chat session`,
          });
          onProjectSelected?.(selectedProject);
        },
        onError: () => {
          toast({
            title: 'Error',
            description: 'Failed to lock project to chat',
            variant: 'destructive',
          });
        },
      }
    );
  };

  return (
    <Card className="border-dashed border-primary/30 bg-card/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Folder className="h-5 w-5" />
          Select a Project for This Chat
        </CardTitle>
        <CardDescription>
          Lock a project to this chat to keep context and operations tied together. You can also download a new project.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {projects.length > 0 ? (
          <>
            <div className="space-y-2">
              <p className="text-sm font-medium">Downloaded Projects</p>
              <ScrollArea className="h-48 border rounded-md p-4 space-y-2">
                {projects.map((project) => (
                  <div
                    key={project.projectId}
                    onClick={() => handleSelectProject(project.projectId)}
                    className={`p-3 rounded cursor-pointer transition-colors ${
                      selectedProject === project.projectId
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted hover:bg-muted/80'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-medium text-sm">{project.repo}</p>
                        <p className="text-xs text-muted-foreground">{project.owner}</p>
                      </div>
                      {project.lastUpdate && (
                        <Badge variant="outline" className="text-xs">
                          {new Date(project.lastUpdate).toLocaleDateString()}
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </ScrollArea>
            </div>

            <Button
              onClick={handleLockProject}
              disabled={!selectedProject || isPending}
              className="w-full"
            >
              {isPending ? 'Locking...' : 'Lock Selected Project'}
            </Button>
          </>
        ) : (
          <div className="text-center py-8 space-y-4">
            <p className="text-muted-foreground">No projects downloaded yet</p>
            <Button onClick={onDownloadClick} variant="outline" className="w-full">
              <Download className="mr-2 h-4 w-4" />
              Download a Project
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
