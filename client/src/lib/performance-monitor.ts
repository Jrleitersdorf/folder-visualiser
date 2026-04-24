export interface PerformanceMetrics {
  zipProcessingTime: number;
  treeRenderTime: number;
  totalMemoryUsage: number;
  nodeCount: number;
  fps?: number;
}

export class PerformanceMonitor {
  private metrics: Partial<PerformanceMetrics> = {};
  private startTimes: Map<string, number> = new Map();
  private fpsHistory: number[] = [];
  private lastFrameTime = 0;

  startTimer(key: string) {
    this.startTimes.set(key, performance.now());
  }

  endTimer(key: string): number {
    const startTime = this.startTimes.get(key);
    if (startTime) {
      const duration = performance.now() - startTime;
      this.startTimes.delete(key);
      return duration;
    }
    return 0;
  }

  recordZipProcessing(duration: number) {
    this.metrics.zipProcessingTime = duration;
  }

  recordTreeRender(duration: number) {
    this.metrics.treeRenderTime = duration;
  }

  recordNodeCount(count: number) {
    this.metrics.nodeCount = count;
  }

  measureMemoryUsage() {
    if ('memory' in performance) {
      // @ts-ignore - Chrome-specific API
      const memory = (performance as any).memory;
      this.metrics.totalMemoryUsage = memory.usedJSHeapSize / (1024 * 1024); // MB
    }
  }

  startFPSMonitoring() {
    const measureFPS = (currentTime: number) => {
      if (this.lastFrameTime > 0) {
        const fps = 1000 / (currentTime - this.lastFrameTime);
        this.fpsHistory.push(fps);
        
        // Keep only last 60 frames
        if (this.fpsHistory.length > 60) {
          this.fpsHistory.shift();
        }
        
        // Calculate average FPS
        const avgFPS = this.fpsHistory.reduce((a, b) => a + b, 0) / this.fpsHistory.length;
        this.metrics.fps = Math.round(avgFPS);
      }
      
      this.lastFrameTime = currentTime;
      requestAnimationFrame(measureFPS);
    };
    
    requestAnimationFrame(measureFPS);
  }

  getMetrics(): PerformanceMetrics {
    this.measureMemoryUsage();
    return {
      zipProcessingTime: this.metrics.zipProcessingTime || 0,
      treeRenderTime: this.metrics.treeRenderTime || 0,
      totalMemoryUsage: this.metrics.totalMemoryUsage || 0,
      nodeCount: this.metrics.nodeCount || 0,
      fps: this.metrics.fps
    };
  }

  logMetrics() {
    const metrics = this.getMetrics();
    console.log('Performance Metrics:', {
      'ZIP Processing': `${metrics.zipProcessingTime.toFixed(2)}ms`,
      'Tree Render': `${metrics.treeRenderTime.toFixed(2)}ms`,
      'Memory Usage': `${metrics.totalMemoryUsage.toFixed(2)}MB`,
      'Node Count': metrics.nodeCount,
      'Average FPS': metrics.fps || 'N/A'
    });
    
    // Warn about performance issues
    if (metrics.zipProcessingTime > 5000) {
      console.warn('⚠️ ZIP processing is slow (>5s). Consider using Web Workers.');
    }
    if (metrics.fps && metrics.fps < 30) {
      console.warn('⚠️ Low FPS detected. Consider optimizing rendering.');
    }
    if (metrics.totalMemoryUsage > 100) {
      console.warn('⚠️ High memory usage detected (>100MB).');
    }
  }

  reset() {
    this.metrics = {};
    this.startTimes.clear();
    this.fpsHistory = [];
  }
}

// Global performance monitor instance
export const performanceMonitor = new PerformanceMonitor();