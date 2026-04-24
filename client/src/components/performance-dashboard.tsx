import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { performanceMonitor, PerformanceMetrics } from "@/lib/performance-monitor";
import { Activity, Clock, Database, Folder, Gauge, RefreshCw } from "lucide-react";

interface PerformanceDashboardProps {
  isVisible: boolean;
  onClose: () => void;
}

export function PerformanceDashboard({ isVisible, onClose }: PerformanceDashboardProps) {
  const [metrics, setMetrics] = useState<PerformanceMetrics>({
    zipProcessingTime: 0,
    treeRenderTime: 0,
    totalMemoryUsage: 0,
    nodeCount: 0,
    fps: 0
  });

  useEffect(() => {
    if (!isVisible) return;

    const updateMetrics = () => {
      setMetrics(performanceMonitor.getMetrics());
    };

    updateMetrics();
    const interval = setInterval(updateMetrics, 1000);

    return () => clearInterval(interval);
  }, [isVisible]);

  if (!isVisible) return null;

  const getPerformanceStatus = (metric: string, value: number) => {
    switch (metric) {
      case 'zipProcessing':
        if (value < 2000) return { status: 'good', color: 'bg-green-500' };
        if (value < 5000) return { status: 'warning', color: 'bg-yellow-500' };
        return { status: 'poor', color: 'bg-red-500' };
      
      case 'memory':
        if (value < 50) return { status: 'good', color: 'bg-green-500' };
        if (value < 100) return { status: 'warning', color: 'bg-yellow-500' };
        return { status: 'poor', color: 'bg-red-500' };
      
      case 'fps':
        if (value >= 50) return { status: 'good', color: 'bg-green-500' };
        if (value >= 30) return { status: 'warning', color: 'bg-yellow-500' };
        return { status: 'poor', color: 'bg-red-500' };
      
      default:
        return { status: 'unknown', color: 'bg-gray-500' };
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
      <Card className="w-full max-w-4xl mx-4 max-h-[90vh] overflow-y-auto bg-background border-border">
        <CardHeader className="flex flex-row items-center justify-between border-b border-border">
          <CardTitle className="flex items-center gap-2 text-foreground">
            <Activity className="h-5 w-5" />
            Performance Dashboard
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                performanceMonitor.reset();
                setMetrics(performanceMonitor.getMetrics());
              }}
            >
              <RefreshCw className="h-4 w-4" />
              Reset
            </Button>
            <Button variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {/* ZIP Processing Performance */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-blue-600" />
                    <span className="text-sm font-medium">ZIP Processing</span>
                  </div>
                  <Badge 
                    className={`text-white ${getPerformanceStatus('zipProcessing', metrics.zipProcessingTime).color}`}
                  >
                    {getPerformanceStatus('zipProcessing', metrics.zipProcessingTime).status}
                  </Badge>
                </div>
                <div className="mt-2">
                  <div className="text-2xl font-bold">
                    {metrics.zipProcessingTime > 0 ? `${metrics.zipProcessingTime.toFixed(0)}ms` : 'N/A'}
                  </div>
                  <div className="text-xs text-gray-500">Last ZIP file</div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Database className="h-4 w-4 text-purple-600" />
                    <span className="text-sm font-medium">Memory Usage</span>
                  </div>
                  <Badge 
                    className={`text-white ${getPerformanceStatus('memory', metrics.totalMemoryUsage).color}`}
                  >
                    {getPerformanceStatus('memory', metrics.totalMemoryUsage).status}
                  </Badge>
                </div>
                <div className="mt-2">
                  <div className="text-2xl font-bold">
                    {metrics.totalMemoryUsage > 0 ? `${metrics.totalMemoryUsage.toFixed(1)}MB` : 'N/A'}
                  </div>
                  <div className="text-xs text-gray-500">Current usage</div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Folder className="h-4 w-4 text-green-600" />
                    <span className="text-sm font-medium">Node Count</span>
                  </div>
                </div>
                <div className="mt-2">
                  <div className="text-2xl font-bold">
                    {metrics.nodeCount > 0 ? metrics.nodeCount.toLocaleString() : 'N/A'}
                  </div>
                  <div className="text-xs text-gray-500">Total folders</div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Gauge className="h-4 w-4 text-orange-600" />
                    <span className="text-sm font-medium">Frame Rate</span>
                  </div>
                  <Badge 
                    className={`text-white ${getPerformanceStatus('fps', metrics.fps || 0).color}`}
                  >
                    {getPerformanceStatus('fps', metrics.fps || 0).status}
                  </Badge>
                </div>
                <div className="mt-2">
                  <div className="text-2xl font-bold">
                    {metrics.fps ? `${metrics.fps}fps` : 'N/A'}
                  </div>
                  <div className="text-xs text-gray-500">Average FPS</div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Performance Recommendations */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Performance Recommendations</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {metrics.zipProcessingTime > 5000 && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                    <div className="text-red-800 font-medium">Slow ZIP Processing</div>
                    <div className="text-red-600 text-sm">
                      ZIP processing is taking over 5 seconds. Consider using Web Workers or smaller files.
                    </div>
                  </div>
                )}
                
                {metrics.totalMemoryUsage > 100 && (
                  <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <div className="text-yellow-800 font-medium">High Memory Usage</div>
                    <div className="text-yellow-600 text-sm">
                      Memory usage is above 100MB. Consider implementing virtual scrolling for large datasets.
                    </div>
                  </div>
                )}
                
                {metrics.fps && metrics.fps < 30 && (
                  <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg">
                    <div className="text-orange-800 font-medium">Low Frame Rate</div>
                    <div className="text-orange-600 text-sm">
                      Frame rate is below 30fps. Consider optimizing rendering or reducing visual complexity.
                    </div>
                  </div>
                )}
                
                {metrics.nodeCount > 1000 && (
                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                    <div className="text-blue-800 font-medium">Large Dataset</div>
                    <div className="text-blue-600 text-sm">
                      Processing over 1,000 nodes. Consider implementing pagination or virtualization.
                    </div>
                  </div>
                )}
                
                {metrics.zipProcessingTime < 2000 && metrics.totalMemoryUsage < 50 && (metrics.fps || 0) >= 50 && (
                  <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                    <div className="text-green-800 font-medium">Excellent Performance</div>
                    <div className="text-green-600 text-sm">
                      All performance metrics are within optimal ranges.
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </CardContent>
      </Card>
    </div>
  );
}