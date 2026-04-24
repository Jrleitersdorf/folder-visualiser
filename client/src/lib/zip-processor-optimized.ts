import { TreeNode } from './tree-utils';

export interface ProcessedZipData {
  tree: TreeNode;
  statistics: {
    totalFolders: number;
    maxDepth: number;
    rootFolders: number;
  };
}

export interface ZipProcessorOptions {
  onProgress?: (progress: number, message: string) => void;
  onError?: (error: string) => void;
}

export class ZipProcessor {
  private worker: Worker | null = null;
  private currentResolver: ((data: ProcessedZipData) => void) | null = null;
  private currentRejecter: ((error: Error) => void) | null = null;

  constructor(private options: ZipProcessorOptions = {}) {
    this.initializeWorker();
  }

  private initializeWorker() {
    try {
      // Create worker from the worker file
      this.worker = new Worker(
        new URL('../workers/zip-processor.worker.ts', import.meta.url),
        { type: 'module' }
      );

      this.worker.onmessage = (event) => {
        const { type, data, progress, message } = event.data;

        switch (type) {
          case 'PROGRESS':
            if (this.options.onProgress && typeof progress === 'number') {
              this.options.onProgress(progress, message || '');
            }
            break;

          case 'SUCCESS':
            if (this.currentResolver && data) {
              this.currentResolver(data);
              this.currentResolver = null;
              this.currentRejecter = null;
            }
            break;

          case 'ERROR':
            if (this.currentRejecter) {
              this.currentRejecter(new Error(message || 'Unknown error'));
              this.currentResolver = null;
              this.currentRejecter = null;
            }
            if (this.options.onError) {
              this.options.onError(message || 'Unknown error');
            }
            break;
        }
      };

      this.worker.onerror = (error) => {
        const errorMessage = `Worker error: ${error.message}`;
        if (this.currentRejecter) {
          this.currentRejecter(new Error(errorMessage));
          this.currentResolver = null;
          this.currentRejecter = null;
        }
        if (this.options.onError) {
          this.options.onError(errorMessage);
        }
      };
    } catch (error) {
      console.error('Failed to initialize Web Worker:', error);
      // Fallback to main thread processing if worker fails
      this.worker = null;
    }
  }

  async processZipFile(file: File): Promise<ProcessedZipData> {
    if (!this.worker) {
      // Fallback to main thread processing
      return this.processZipFileMainThread(file);
    }

    return new Promise((resolve, reject) => {
      if (!this.worker) {
        reject(new Error('Worker not available'));
        return;
      }

      this.currentResolver = resolve;
      this.currentRejecter = reject;

      // Convert file to ArrayBuffer and send to worker
      file.arrayBuffer().then(buffer => {
        if (this.worker) {
          this.worker.postMessage({
            type: 'PROCESS_ZIP',
            data: buffer
          });
        }
      }).catch(reject);
    });
  }

  private async processZipFileMainThread(file: File): Promise<ProcessedZipData> {
    // Fallback implementation using the original processor for compatibility
    const { processZipFile } = await import('./zip-processor');
    return processZipFile(file);
  }

  destroy() {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.currentResolver = null;
    this.currentRejecter = null;
  }
}

// Singleton instance for easy use
let globalProcessor: ZipProcessor | null = null;

export function getZipProcessor(options?: ZipProcessorOptions): ZipProcessor {
  if (!globalProcessor) {
    globalProcessor = new ZipProcessor(options);
  }
  return globalProcessor;
}

export function resetZipProcessor() {
  if (globalProcessor) {
    globalProcessor.destroy();
    globalProcessor = null;
  }
}