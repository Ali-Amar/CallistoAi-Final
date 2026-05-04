import { useState } from 'react';
import { format } from 'date-fns';
import { MessageSquare, Trash2, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useChatHistory, useDeleteChat, type ChatHistoryItem } from '@/hooks/use-chat-history';
import { toast } from '@/hooks/use-toast';

interface ChatSidebarProps {
  currentSessionId?: string;
  onSelectChat: (sessionId: string) => void;
  onNewChat?: () => void;
}

export function ChatSidebar({ currentSessionId, onSelectChat, onNewChat }: ChatSidebarProps) {
  const { data: chats = [], isLoading } = useChatHistory();
  const { mutate: deleteChat, isPending: isDeleting } = useDeleteChat();
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(null);

  const handleDelete = (sessionId: string) => {
    setDeletingSessionId(sessionId);
  };

  const confirmDelete = () => {
    if (!deletingSessionId) return;

    deleteChat(deletingSessionId, {
      onSuccess: () => {
        toast({
          title: 'Chat deleted',
          description: 'The chat has been deleted along with its pipeline',
        });
        setDeletingSessionId(null);
      },
      onError: () => {
        toast({
          title: 'Error',
          description: 'Failed to delete chat',
          variant: 'destructive',
        });
      },
    });
  };

  return (
    <div className="flex flex-col h-full bg-card border-r">
      <div className="p-4 border-b space-y-2">
        <h2 className="font-semibold text-sm">Chat History</h2>
        <Button
          onClick={onNewChat}
          variant="outline"
          size="sm"
          className="w-full"
        >
          <MessageSquare className="mr-2 h-4 w-4" />
          New Chat
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="space-y-1 p-4">
          {isLoading ? (
            <div className="text-center py-8 text-sm text-muted-foreground">
              Loading chats...
            </div>
          ) : chats.length === 0 ? (
            <div className="text-center py-8 text-sm text-muted-foreground">
              No chats yet
            </div>
          ) : (
            chats.map((chat) => (
              <div
                key={chat.sessionId}
                className={`p-3 rounded-lg cursor-pointer transition-colors group ${
                  currentSessionId === chat.sessionId
                    ? 'bg-primary text-primary-foreground'
                    : 'hover:bg-muted'
                }`}
              >
                <div
                  onClick={() => onSelectChat(chat.sessionId)}
                  className="space-y-1"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">
                        {chat.projectName || chat.projectId}
                      </p>
                      {chat.lastMessage && (
                        <p className="text-xs text-muted-foreground truncate">
                          {chat.lastMessage}
                        </p>
                      )}
                    </div>
                    <Badge variant="outline" className="ml-2 text-xs">
                      {chat.messageCount}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(chat.updatedAt), 'MMM d, HH:mm')}
                  </p>
                </div>

                <div className="flex gap-1 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectChat(chat.sessionId);
                    }}
                  >
                    <ExternalLink className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 text-destructive hover:text-destructive"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(chat.sessionId);
                    }}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </ScrollArea>

      <AlertDialog open={!!deletingSessionId} onOpenChange={(open) => !open && setDeletingSessionId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Chat</AlertDialogTitle>
            <AlertDialogDescription>
              This will delete the chat and all associated CI/CD pipelines and operations in Jenkins. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex gap-3">
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
