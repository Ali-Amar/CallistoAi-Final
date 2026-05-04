/**
 * useFileDrop Hook
 * Custom hook for handling drag-and-drop file operations
 */

import { useState, useCallback, useRef, DragEvent } from 'react';
import { parseFile, ParseResult, validateFile, ParsedCredential } from '@/lib/file-parser';

export interface UseFileDropOptions {
  acceptedTypes?: string[];
  maxSize?: number;
  multiple?: boolean;
  onFileParsed?: (result: ParseResult, file: File) => void;
  onError?: (error: string) => void;
}

export interface UseFileDropReturn {
  isDragging: boolean;
  isProcessing: boolean;
  error: string | null;
  parsedResults: ParseResult[];
  allCredentials: ParsedCredential[];
  handleDragEnter: (e: DragEvent<HTMLElement>) => void;
  handleDragLeave: (e: DragEvent<HTMLElement>) => void;
  handleDragOver: (e: DragEvent<HTMLElement>) => void;
  handleDrop: (e: DragEvent<HTMLElement>) => void;
  handleFileSelect: (files: FileList | null) => void;
  clearResults: () => void;
  clearError: () => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
  openFileDialog: () => void;
}

export function useFileDrop(options: UseFileDropOptions = {}): UseFileDropReturn {
  const {
    acceptedTypes = ['.env', '.txt', '.pdf', '.docx'],
    maxSize = 10 * 1024 * 1024, // 10MB
    multiple = false,
    onFileParsed,
    onError,
  } = options;

  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [parsedResults, setParsedResults] = useState<ParseResult[]>([]);
  
  const dragCounterRef = useRef(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Calculate all credentials from parsed results
  const allCredentials = parsedResults.flatMap(r => r.credentials);

  const processFile = useCallback(async (file: File) => {
    const validation = validateFile(file, { maxSize, acceptedTypes });
    
    if (!validation.valid) {
      const errorMsg = validation.error || 'Invalid file';
      setError(errorMsg);
      onError?.(errorMsg);
      return null;
    }

    try {
      const result = await parseFile(file);
      onFileParsed?.(result, file);
      return result;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to parse file';
      setError(errorMsg);
      onError?.(errorMsg);
      return null;
    }
  }, [maxSize, acceptedTypes, onFileParsed, onError]);

  const processFiles = useCallback(async (files: File[]) => {
    setIsProcessing(true);
    setError(null);

    const filesToProcess = multiple ? files : files.slice(0, 1);
    const results: ParseResult[] = [];

    for (const file of filesToProcess) {
      const result = await processFile(file);
      if (result) {
        results.push(result);
      }
    }

    setParsedResults(prev => multiple ? [...prev, ...results] : results);
    setIsProcessing(false);
  }, [multiple, processFile]);

  const handleDragEnter = useCallback((e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current++;
    
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current--;
    
    if (dragCounterRef.current === 0) {
      setIsDragging(false);
    }
  }, []);

  const handleDragOver = useCallback((e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    
    setIsDragging(false);
    dragCounterRef.current = 0;

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      processFiles(files);
    }
  }, [processFiles]);

  const handleFileSelect = useCallback((files: FileList | null) => {
    if (files && files.length > 0) {
      processFiles(Array.from(files));
    }
  }, [processFiles]);

  const clearResults = useCallback(() => {
    setParsedResults([]);
    setError(null);
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const openFileDialog = useCallback(() => {
    inputRef.current?.click();
  }, []);

  return {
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
  };
}
