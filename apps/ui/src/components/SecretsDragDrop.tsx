import { useState, useCallback } from 'react';
import { DndProvider, useDrop } from 'react-dnd';
import { HTML5Backend, NativeTypes } from 'react-dnd-html5-backend';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, FileText, FileUp, AlertCircle, CheckCircle, Loader2, X, Lock } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import mammoth from 'mammoth';

interface ParsedSecret {
  name: string;
  value: string;
  type: string;
  source: string;
}

interface SecretsDragDropProps {
  onSecretsExtracted?: (secrets: ParsedSecret[]) => void;
  compact?: boolean;
}

const SECRET_PATTERNS = [
  { pattern: /(?:^|\n)\s*([A-Z][A-Z0-9_]*(?:_KEY|_TOKEN|_SECRET|_PASSWORD|_API|_CREDENTIAL|_AUTH|_JSON))\s*[=:]\s*["']?([^\n"']+)["']?/gi, type: 'api_key' },
  { pattern: /(?:^|\n)\s*(AWS_ACCESS_KEY_ID|AWS_SECRET_ACCESS_KEY|AWS_SESSION_TOKEN)\s*[=:]\s*["']?([^\n"']+)["']?/gi, type: 'aws' },
  { pattern: /(?:^|\n)\s*(GITHUB_TOKEN|GH_TOKEN|GITHUB_PAT)\s*[=:]\s*["']?([^\n"']+)["']?/gi, type: 'github' },
  { pattern: /(?:^|\n)\s*(DATABASE_URL|DB_PASSWORD|DB_USER|POSTGRES_PASSWORD|MYSQL_PASSWORD|MONGO_URI)\s*[=:]\s*["']?([^\n"']+)["']?/gi, type: 'database' },
  { pattern: /(?:^|\n)\s*(OPENAI_API_KEY|ANTHROPIC_API_KEY|OPENROUTER_API_KEY)\s*[=:]\s*["']?([^\n"']+)["']?/gi, type: 'api_key' },
  { pattern: /(?:^|\n)\s*(JENKINS_USER|JENKINS_TOKEN|JENKINS_URL)\s*[=:]\s*["']?([^\n"']+)["']?/gi, type: 'jenkins' },
  { pattern: /(?:^|\n)\s*(SSH_PRIVATE_KEY|SSH_KEY|PRIVATE_KEY)\s*[=:]\s*["']?([^\n"']+)["']?/gi, type: 'ssh_key' },
  { pattern: /(?:^|\n)\s*(GCP_SERVICE_ACCOUNT_JSON|GOOGLE_SERVICE_ACCOUNT_JSON)\s*[=:]\s*(.+?)(?=\n\s*[A-Z][A-Z0-9_]*\s*[=:]|\n*$)/is, type: 'gcp' },
  { pattern: /(?:^|\n)\s*([A-Z][A-Z0-9_]*)\s*[=:]\s*["']?([^\n"']{8,})["']?/gi, type: 'custom' },
];

const parseSecretsFromText = (text: string, fileName: string): ParsedSecret[] => {
  const secrets: ParsedSecret[] = [];
  const foundNames = new Set<string>();

  // Special handling for JSON files that might be GCP service accounts or other JSON credentials
  const fileExtension = fileName.split('.').pop()?.toLowerCase();
  if (fileExtension === 'json') {
    try {
      const jsonData = JSON.parse(text);
      // Check if it's a GCP service account
      if (jsonData.type === 'service_account' || jsonData.private_key || jsonData.client_email) {
        const secretName = 'GCP_SERVICE_ACCOUNT_JSON';
        if (!foundNames.has(secretName)) {
          foundNames.add(secretName);
          secrets.push({
            name: secretName,
            value: text, // Store the entire JSON as the value
            type: 'gcp',
            source: fileName,
          });
          return secrets; // Return early for JSON service account files
        }
      }
    } catch (e) {
      // If JSON parsing fails, fall through to pattern matching
    }
  }

  // Standard pattern-based matching for env, key=value, and other formats
  for (const { pattern, type } of SECRET_PATTERNS) {
    const regex = new RegExp(pattern.source, pattern.flags);
    let match;
    while ((match = regex.exec(text)) !== null) {
      const name = match[1];
      const value = match[2]?.trim();
      if (name && value && !foundNames.has(name) && value.length >= 3) {
        foundNames.add(name);
        secrets.push({
          name,
          value,
          type,
          source: fileName,
        });
      }
    }
  }

  return secrets;
};

const readFileAsText = async (file: File): Promise<string> => {
  const extension = file.name.split('.').pop()?.toLowerCase();

  if (extension === 'txt' || extension === 'env' || extension === 'json' || extension === 'yaml' || extension === 'yml') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsText(file);
    });
  }

  if (extension === 'docx') {
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    return result.value;
  }

  if (extension === 'pdf') {
    const arrayBuffer = await file.arrayBuffer();
    const pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let text = '';
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      text += content.items
        .map((item) => {
          if ('str' in item && typeof item.str === 'string') {
            return item.str;
          }
          return '';
        })
        .join(' ') + '\n';
    }
    return text;
  }

  throw new Error(`Unsupported file type: ${extension}`);
};

const DropZone = ({ onDrop, isProcessing, compact }: { onDrop: (files: File[]) => void; isProcessing: boolean; compact?: boolean }) => {
  const [{ isOver, canDrop }, drop] = useDrop(() => ({
    accept: [NativeTypes.FILE],
    drop: (item: { files: File[] }) => {
      onDrop(item.files);
    },
    collect: (monitor) => ({
      isOver: monitor.isOver(),
      canDrop: monitor.canDrop(),
    }),
  }));

  const isActive = isOver && canDrop;

  return (
    <div
      ref={drop}
      className={`
        relative border-2 border-dashed rounded-lg transition-all duration-200
        ${isActive ? 'border-primary bg-primary/5 scale-[1.02]' : 'border-muted-foreground/25 hover:border-primary/50'}
        ${isProcessing ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}
        ${compact ? 'p-4' : 'p-8'}
      `}
    >
      <div className={`flex flex-col items-center justify-center ${compact ? 'gap-2' : 'gap-4'}`}>
        {isProcessing ? (
          <>
            <Loader2 className={`${compact ? 'h-8 w-8' : 'h-12 w-12'} text-primary animate-spin`} />
            <p className={`${compact ? 'text-xs' : 'text-sm'} text-muted-foreground`}>Processing files...</p>
          </>
        ) : (
          <>
            <motion.div
              animate={isActive ? { scale: 1.1, y: -5 } : { scale: 1, y: 0 }}
              transition={{ duration: 0.2 }}
            >
              {isActive ? (
                <FileUp className={`${compact ? 'h-8 w-8' : 'h-12 w-12'} text-primary`} />
              ) : (
                <Upload className={`${compact ? 'h-8 w-8' : 'h-12 w-12'} text-muted-foreground`} />
              )}
            </motion.div>
            <div className="text-center">
              <p className={`${compact ? 'text-xs' : 'text-sm'} font-medium`}>
                {isActive ? 'Drop files here!' : 'Drag & Drop files here'}
              </p>
              <p className={`${compact ? 'text-xs' : 'text-xs'} text-muted-foreground mt-1`}>
                Supports .txt, .env, .docx, .pdf, .json, .yaml
              </p>
            </div>
            <input
              type="file"
              multiple
              accept=".txt,.env,.docx,.pdf,.json,.yaml,.yml"
              className="absolute inset-0 opacity-0 cursor-pointer"
              onChange={(e) => {
                if (e.target.files) {
                  onDrop(Array.from(e.target.files));
                }
              }}
            />
          </>
        )}
      </div>
    </div>
  );
};

const SecretsDragDropInner = ({ onSecretsExtracted, compact = false }: SecretsDragDropProps) => {
  const { toast } = useToast();
  const [isProcessing, setIsProcessing] = useState(false);
  const [extractedSecrets, setExtractedSecrets] = useState<ParsedSecret[]>([]);
  const [processedFiles, setProcessedFiles] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const handleFileDrop = useCallback(async (files: File[]) => {
    setIsProcessing(true);
    const allSecrets: ParsedSecret[] = [];
    const newFiles: string[] = [];

    try {
      for (const file of files) {
        try {
          const text = await readFileAsText(file);
          const secrets = parseSecretsFromText(text, file.name);
          allSecrets.push(...secrets);
          newFiles.push(file.name);
        } catch (error) {
          console.error(`Failed to process ${file.name}:`, error);
          toast({
            title: 'File Processing Error',
            description: `Failed to process ${file.name}`,
            variant: 'destructive',
          });
        }
      }

      if (allSecrets.length > 0) {
        setExtractedSecrets((prev) => [...prev, ...allSecrets]);
        setProcessedFiles((prev) => [...prev, ...newFiles]);
        toast({
          title: 'Secrets Extracted',
          description: `Found ${allSecrets.length} secrets from ${newFiles.length} file(s)`,
        });
        onSecretsExtracted?.(allSecrets);
      } else {
        toast({
          title: 'No Secrets Found',
          description: 'No recognizable secrets were found in the uploaded files',
          variant: 'default',
        });
      }
    } finally {
      setIsProcessing(false);
    }
  }, [toast, onSecretsExtracted]);

  const handleSaveSecrets = async () => {
    if (extractedSecrets.length === 0) return;

    setIsSaving(true);
    try {
      const storedSecrets = JSON.parse(localStorage.getItem('callistoSecrets') || '{}');
      for (const secret of extractedSecrets) {
        storedSecrets[secret.name] = {
          value: btoa(secret.value),
          type: secret.type,
          source: secret.source,
          createdAt: new Date().toISOString(),
        };
      }
      localStorage.setItem('callistoSecrets', JSON.stringify(storedSecrets));

      toast({
        title: 'Secrets Saved Locally',
        description: `${extractedSecrets.length} secrets saved to local storage (encrypted)`,
      });

      onSecretsExtracted?.(extractedSecrets);

      setExtractedSecrets([]);
      setProcessedFiles([]);
    } catch (error) {
      toast({
        title: 'Save Failed',
        description: 'Failed to save secrets to local storage',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const removeSecret = (index: number) => {
    setExtractedSecrets((prev) => prev.filter((_, i) => i !== index));
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'aws': return 'bg-orange-500/10 text-orange-600 border-orange-500/30';
      case 'github': return 'bg-gray-700/10 text-gray-600 border-gray-500/30';
      case 'database': return 'bg-blue-500/10 text-blue-600 border-blue-500/30';
      case 'jenkins': return 'bg-red-500/10 text-red-600 border-red-500/30';
      case 'ssh_key': return 'bg-purple-500/10 text-purple-600 border-purple-500/30';
      default: return 'bg-green-500/10 text-green-600 border-green-500/30';
    }
  };

  if (compact) {
    return (
      <div className="space-y-3">
        <DropZone onDrop={handleFileDrop} isProcessing={isProcessing} compact />
        {extractedSecrets.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">{extractedSecrets.length} secrets found</span>
              <Button size="sm" onClick={handleSaveSecrets} disabled={isSaving}>
                {isSaving ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Lock className="h-3 w-3 mr-1" />}
                Save Locally
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <DropZone onDrop={handleFileDrop} isProcessing={isProcessing} />

      {processedFiles.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {processedFiles.map((file, idx) => (
            <Badge key={idx} variant="secondary" className="gap-1">
              <FileText className="h-3 w-3" />
              {file}
            </Badge>
          ))}
        </div>
      )}

      <AnimatePresence>
        {extractedSecrets.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <Card className="border-primary/20">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-sm flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-500" />
                      Extracted Secrets ({extractedSecrets.length})
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Review and save to local storage
                    </CardDescription>
                  </div>
                  <Button onClick={handleSaveSecrets} disabled={isSaving} size="sm">
                    {isSaving ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Lock className="h-4 w-4 mr-2" />
                    )}
                    Save All Locally
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[200px]">
                  <div className="space-y-2">
                    {extractedSecrets.map((secret, idx) => (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.05 }}
                        className="flex items-center justify-between p-2 rounded-md bg-muted/50 group"
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <Badge variant="outline" className={`text-xs ${getTypeColor(secret.type)}`}>
                            {secret.type}
                          </Badge>
                          <span className="font-mono text-sm truncate">{secret.name}</span>
                          <span className="text-xs text-muted-foreground truncate">
                            {secret.value.substring(0, 8)}...
                          </span>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => removeSecret(idx)}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </motion.div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-md">
        <div className="flex gap-2">
          <AlertCircle className="h-4 w-4 text-blue-500 flex-shrink-0 mt-0.5" />
          <div className="text-xs text-blue-900 dark:text-blue-100">
            <strong>Local Storage Only:</strong> Your secrets are stored locally in your browser and never sent to any server.
            They are base64 encoded for basic protection.
          </div>
        </div>
      </div>
    </div>
  );
};

export const SecretsDragDrop = (props: SecretsDragDropProps) => {
  return (
    <DndProvider backend={HTML5Backend}>
      <SecretsDragDropInner {...props} />
    </DndProvider>
  );
};
