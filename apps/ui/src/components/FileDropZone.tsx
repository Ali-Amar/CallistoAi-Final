/**
 * FileDropZone Component
 * Reusable drag-and-drop file upload component with credential parsing
 */

import React, { forwardRef, useImperativeHandle } from 'react';
import { cn } from '@/lib/utils';
import { useFileDrop, UseFileDropOptions } from '@/hooks/use-file-drop';
import { ParseResult, ParsedCredential, formatFileSize } from '@/lib/file-parser';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Upload,
  FileText,
  FileSpreadsheet,
  File,
  X,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Trash2,
} from 'lucide-react';

export interface FileDropZoneProps extends UseFileDropOptions {
  className?: string;
  showParsedResults?: boolean;
  showCredentialPreview?: boolean;
  onCredentialsSelected?: (credentials: ParsedCredential[]) => void;
  compact?: boolean;
  disabled?: boolean;
  children?: React.ReactNode;
}

export interface FileDropZoneRef {
  clearResults: () => void;
  openFileDialog: () => void;
  getCredentials: () => ParsedCredential[];
}

const getFileIcon = (fileName: string) => {
  const ext = fileName.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'pdf':
      return <FileSpreadsheet className="h-4 w-4 text-red-500" />;
    case 'docx':
    case 'doc':
      return <FileText className="h-4 w-4 text-blue-500" />;
    case 'txt':
    case 'env':
      return <File className="h-4 w-4 text-gray-500" />;
    default:
      return <File className="h-4 w-4" />;
  }
};

const getConfidenceColor = (confidence: number): string => {
  if (confidence >= 0.9) return 'bg-green-500';
  if (confidence >= 0.7) return 'bg-yellow-500';
  return 'bg-orange-500';
};

export const FileDropZone = forwardRef<FileDropZoneRef, FileDropZoneProps>(
  (
    {
      className,
      showParsedResults = true,
      showCredentialPreview = true,
      onCredentialsSelected,
      compact = false,
      disabled = false,
      children,
      ...hookOptions
    },
    ref
  ) => {
    const {
      isDragging,
      isProcessing,
      error,
      parsedResults,
      allCredentials,
      handleDragEnter,
      handleDragLeave,
      handleDragOver,
      handleDrop,
      handleFileSelect,
      clearResults,
      clearError,
      inputRef,
      openFileDialog,
    } = useFileDrop(hookOptions);

    // Expose methods via ref
    useImperativeHandle(ref, () => ({
      clearResults,
      openFileDialog,
      getCredentials: () => allCredentials,
    }));

    const acceptedTypesStr = hookOptions.acceptedTypes?.join(', ') || '.env, .txt, .pdf, .docx';

    const handleSelectCredentials = () => {
      if (allCredentials.length > 0) {
        onCredentialsSelected?.(allCredentials);
      }
    };

    return (
      <div className={cn('space-y-4', className)}>
        {/* Drop Zone */}
        <div
          className={cn(
            'relative border-2 border-dashed rounded-lg transition-all duration-200',
            compact ? 'p-4' : 'p-8',
            isDragging && 'border-primary bg-primary/5 scale-[1.02]',
            !isDragging && 'border-muted-foreground/25 hover:border-muted-foreground/50',
            disabled && 'opacity-50 cursor-not-allowed',
            isProcessing && 'pointer-events-none'
          )}
          onDragEnter={disabled ? undefined : handleDragEnter}
          onDragLeave={disabled ? undefined : handleDragLeave}
          onDragOver={disabled ? undefined : handleDragOver}
          onDrop={disabled ? undefined : handleDrop}
        >
          {/* Hidden file input */}
          <input
            ref={inputRef}
            type="file"
            className="hidden"
            accept={hookOptions.acceptedTypes?.map(t => t.startsWith('.') ? t : `.${t}`).join(',')}
            multiple={hookOptions.multiple}
            onChange={(e) => handleFileSelect(e.target.files)}
            disabled={disabled}
          />

          {/* Content */}
          <div className={cn(
            'flex flex-col items-center justify-center text-center',
            compact ? 'gap-2' : 'gap-4'
          )}>
            {isProcessing ? (
              <>
                <Loader2 className={cn('animate-spin text-primary', compact ? 'h-6 w-6' : 'h-12 w-12')} />
                <p className="text-sm text-muted-foreground">Processing files...</p>
              </>
            ) : children ? (
              children
            ) : (
              <>
                <div className={cn(
                  'rounded-full bg-muted p-3',
                  isDragging && 'bg-primary/10'
                )}>
                  <Upload className={cn(
                    'text-muted-foreground',
                    compact ? 'h-5 w-5' : 'h-8 w-8',
                    isDragging && 'text-primary'
                  )} />
                </div>
                <div>
                  <p className={cn('font-medium', compact ? 'text-sm' : 'text-base')}>
                    {isDragging ? 'Drop files here' : 'Drag & drop files here'}
                  </p>
                  <p className={cn('text-muted-foreground', compact ? 'text-xs' : 'text-sm')}>
                    or{' '}
                    <button
                      type="button"
                      className="text-primary hover:underline font-medium"
                      onClick={openFileDialog}
                      disabled={disabled}
                    >
                      browse
                    </button>
                  </p>
                </div>
                {!compact && (
                  <p className="text-xs text-muted-foreground">
                    Supported: {acceptedTypesStr}
                  </p>
                )}
              </>
            )}
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <Alert variant="destructive" className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={clearError}>
              <X className="h-4 w-4" />
            </Button>
          </Alert>
        )}

        {/* Parsed Results */}
        {showParsedResults && parsedResults.length > 0 && (
          <Card className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-medium text-sm">Parsed Files</h4>
              <Button variant="ghost" size="sm" onClick={clearResults}>
                <Trash2 className="h-4 w-4 mr-1" />
                Clear
              </Button>
            </div>
            <ScrollArea className="max-h-40">
              <div className="space-y-2">
                {parsedResults.map((result, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-2 bg-muted rounded-md"
                  >
                    <div className="flex items-center gap-2">
                      {result.success ? (
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-destructive" />
                      )}
                      <span className="text-sm">
                        {result.credentials.length} credential(s) found
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {result.warnings.length > 0 && (
                        <Badge variant="outline" className="text-xs">
                          {result.warnings.length} warning(s)
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </Card>
        )}

        {/* Credential Preview */}
        {showCredentialPreview && allCredentials.length > 0 && (
          <Card className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-medium text-sm">
                Detected Credentials ({allCredentials.length})
              </h4>
              {onCredentialsSelected && (
                <Button size="sm" onClick={handleSelectCredentials}>
                  Import All
                </Button>
              )}
            </div>
            <ScrollArea className="max-h-60">
              <div className="space-y-2">
                {allCredentials.map((cred, index) => (
                  <div
                    key={`${cred.name}-${index}`}
                    className="flex items-center justify-between p-2 bg-muted rounded-md"
                  >
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      {getFileIcon(cred.source)}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{cred.name}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {cred.field} • {cred.source}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="text-xs">
                        {cred.type}
                      </Badge>
                      <div
                        className={cn(
                          'h-2 w-2 rounded-full',
                          getConfidenceColor(cred.confidence)
                        )}
                        title={`Confidence: ${Math.round(cred.confidence * 100)}%`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </Card>
        )}
      </div>
    );
  }
);

FileDropZone.displayName = 'FileDropZone';

export default FileDropZone;
