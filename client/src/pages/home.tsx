import { useState, useCallback, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { DiagramCanvas } from "@/components/diagram-canvas";
import { LoadingScreen } from "@/components/loading-screen";
import { PerformanceDashboard } from "@/components/performance-dashboard";
import { IntegratedRoleToolbar } from "@/components/integrated-role-toolbar";
import { RoleCreationDialog } from "@/components/role-creation-dialog";
import { ComprehensiveRoleTester } from "@/components/comprehensive-role-tester";
import { ComprehensiveRoleManager } from "@/components/comprehensive-role-manager";
import { ColorSchemeSelector, ColorScheme, COLOR_SCHEMES } from "@/components/color-scheme-selector";
import { SettingsPanel } from "@/components/settings-panel";
import { Button } from "@/components/ui/button";
import { Upload, Activity, Users, RotateCcw, Settings } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { getZipProcessor, resetZipProcessor } from "@/lib/zip-processor-optimized";
import { processZipToFolders } from "@/lib/zip-to-folders";
import { performanceMonitor } from "@/lib/performance-monitor";
import { Folder, Connection, Role } from "@shared/schema";

const PROJECT_ID = "default-project"; // For now, using a single project

export default function Home() {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loadingMessage, setLoadingMessage] = useState("");
  const [showPerformanceDashboard, setShowPerformanceDashboard] = useState(false);
  const [layoutType, setLayoutType] = useState<'vertical' | 'radial'>('radial');
  const [showRoleEditor, setShowRoleEditor] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [roleEditMode, setRoleEditMode] = useState<{
    isActive: boolean;
    onFolderClick: (folderId: number) => void;
    getFolderAccessType: (folderId: number) => 'read_write' | 'read_only' | 'no_access' | null;
  } | undefined>(undefined);
  const [isRoleToolbarActive, setIsRoleToolbarActive] = useState(false);
  const [roleFolderPermissions, setRoleFolderPermissions] = useState<{[folderId: number]: 'read_write' | 'read_only' | 'no_access'}>({});
  const [showRoleCreationDialog, setShowRoleCreationDialog] = useState(false);
  const [showComprehensiveRoleManager, setShowComprehensiveRoleManager] = useState(false);
  const [currentColorScheme, setCurrentColorScheme] = useState<ColorScheme>(COLOR_SCHEMES[0]);
  const [showSettingsPanel, setShowSettingsPanel] = useState(false);

  // Listen for permission updates from the integrated toolbar
  useEffect(() => {
    const handlePermissionUpdate = (event: CustomEvent) => {
      const { allPermissions } = event.detail;
      setRoleFolderPermissions(allPermissions);
    };

    window.addEventListener('rolePermissionUpdate', handlePermissionUpdate as EventListener);
    return () => {
      window.removeEventListener('rolePermissionUpdate', handlePermissionUpdate as EventListener);
    };
  }, []);
  const { toast } = useToast();
  const zipProcessorRef = useRef<ReturnType<typeof getZipProcessor> | null>(null);

  // Load existing folders and connections
  useQuery({
    queryKey: [`/api/folders/${PROJECT_ID}`],
    queryFn: async (context) => {
      const res = await fetch(context.queryKey[0]);
      if (!res.ok) throw new Error("Failed to fetch folders");
      const data = await res.json();
      setFolders(data);
      return data;
    }
  });

  useQuery({
    queryKey: [`/api/connections/${PROJECT_ID}`],
    queryFn: async (context) => {
      const res = await fetch(context.queryKey[0]);
      if (!res.ok) throw new Error("Failed to fetch connections");
      const data = await res.json();
      setConnections(data);
      return data;
    }
  });

  // Initialize ZIP processor with progress callbacks and performance monitoring
  useEffect(() => {
    zipProcessorRef.current = getZipProcessor({
      onProgress: (progress, message) => {
        setLoadingProgress(progress);
        setLoadingMessage(message);
      },
      onError: (error) => {
        setIsLoading(false);
        setLoadingProgress(0);
        performanceMonitor.logMetrics();
        toast({
          title: "Processing failed",
          description: error,
          variant: "destructive"
        });
      }
    });

    // Start FPS monitoring for performance tracking
    performanceMonitor.startFPSMonitoring();

    return () => {
      if (zipProcessorRef.current) {
        resetZipProcessor();
      }
    };
  }, [toast]);

  const handleFileUpload = useCallback(async (file: File) => {
    if (!file.name.endsWith('.zip')) {
      toast({
        title: "Invalid file type",
        description: "Please upload a ZIP file",
        variant: "destructive"
      });
      return;
    }

    setIsLoading(true);
    setLoadingProgress(0);
    setLoadingMessage("Starting ZIP processing...");

    try {
      // Start performance monitoring
      performanceMonitor.startTimer('zipProcessing');
      
      // Stage 1: ZIP Extraction
      setLoadingProgress(10);
      setLoadingMessage("Extracting ZIP contents...");
      
      // Use optimized ZIP processor with Web Worker
      if (zipProcessorRef.current) {
        setLoadingProgress(25);
        setLoadingMessage("Reading file structure...");
        
        const treeData = await zipProcessorRef.current.processZipFile(file);
        
        // Record ZIP processing performance
        const zipProcessingTime = performanceMonitor.endTimer('zipProcessing');
        performanceMonitor.recordZipProcessing(zipProcessingTime);
        performanceMonitor.recordNodeCount(treeData.statistics.totalFolders);
        
        // Stage 2: Database Conversion
        setLoadingProgress(60);
        setLoadingMessage("Creating folder hierarchy...");
        performanceMonitor.startTimer('dbConversion');
        
        const result = await processZipToFolders(file, PROJECT_ID);
        
        const dbConversionTime = performanceMonitor.endTimer('dbConversion');
        console.log(`Database conversion took ${dbConversionTime.toFixed(2)}ms`);
        
        // Stage 3: Establishing Connections
        setLoadingProgress(80);
        setLoadingMessage("Establishing connections...");
        
        setFolders(result.folders);
        setConnections(result.connections);
        
        // Stage 4: Applying Layout
        setLoadingProgress(95);
        setLoadingMessage("Applying initial layout...");
        
        // Stage 5: Complete
        setLoadingProgress(100);
        setLoadingMessage("Processing complete!");
        
        // Log performance metrics
        performanceMonitor.logMetrics();
        
        // Close loading screen immediately when complete
        setTimeout(() => {
          setIsLoading(false);
          setLoadingProgress(0);
          
          // Trigger auto-fit to view after folders are rendered
          setTimeout(() => {
            if (result.folders.length > 0) {
              const event = new CustomEvent('autoFitToView');
              window.dispatchEvent(event);
            }
          }, 100);
        }, 250);
        
        toast({
          title: "ZIP file processed successfully",
          description: `Created ${result.folders.length} folders with ${result.connections.length} connections in ${zipProcessingTime.toFixed(0)}ms`
        });
      } else {
        // Fallback to main thread processing
        console.warn('Web Worker not available, falling back to main thread processing');
        const result = await processZipToFolders(file, PROJECT_ID);
        
        const zipProcessingTime = performanceMonitor.endTimer('zipProcessing');
        performanceMonitor.recordZipProcessing(zipProcessingTime);
        
        setFolders(result.folders);
        setConnections(result.connections);
        setIsLoading(false);
        
        performanceMonitor.logMetrics();
        
        toast({
          title: "ZIP file processed successfully",
          description: `Created ${result.folders.length} folders in ${zipProcessingTime.toFixed(0)}ms`
        });
      }
    } catch (error) {
      const zipProcessingTime = performanceMonitor.endTimer('zipProcessing');
      console.error('ZIP processing failed after', zipProcessingTime.toFixed(2), 'ms:', error);
      
      setIsLoading(false);
      setLoadingProgress(0);
      performanceMonitor.logMetrics();
      
      toast({
        title: "Failed to process ZIP file",
        description: error instanceof Error ? error.message : "Please try again with a valid ZIP file",
        variant: "destructive"
      });
    }
  }, [toast]);

  // Modern auto layout using the same optimized algorithms as ZIP processing
  const applyAutoLayout = useCallback(async () => {
    if (folders.length === 0) {
      toast({
        title: "No folders to layout",
        description: "Upload a ZIP file first to create folders",
        variant: "destructive"
      });
      return;
    }

    try {
      setIsLoading(true);
      const layoutName = layoutType === 'radial' ? 'radial' : 'vertical';
      setLoadingMessage(`Optimizing ${layoutName} layout...`);
      setLoadingProgress(10);
      
      // Use the correct endpoint based on selected layout type
      const endpoint = layoutType === 'radial' 
        ? `/api/apply-collision-free-radial-layout/${PROJECT_ID}`
        : `/api/apply-vertical-layout/${PROJECT_ID}`;
      
      setLoadingProgress(30);
      setLoadingMessage(`Analyzing folder hierarchy...`);
      
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      if (!response.ok) {
        throw new Error(`Failed to apply optimized ${layoutName} layout`);
      }

      setLoadingProgress(70);
      setLoadingMessage(`Applying automated optimization...`);
      
      const result = await response.json();
      setFolders(result.folders);
      setConnections(result.connections);
      
      setLoadingProgress(100);
      setLoadingMessage(`Layout optimization complete!`);
      
      // Close loading screen immediately when layout is complete
      setTimeout(() => {
        setIsLoading(false);
        setLoadingProgress(0);
        const event = new CustomEvent('autoFitToView');
        window.dispatchEvent(event);
      }, 200);
      
      toast({
        title: `Optimized ${layoutName} layout applied`,
        description: `Repositioned ${result.folders.length} folders with automated spacing optimization`
      });
    } catch (error) {
      setIsLoading(false);
      setLoadingProgress(0);
      toast({
        title: "Failed to apply optimized layout",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive"
      });
    }
  }, [folders.length, layoutType, toast]);

  // Clear all folders and connections
  const clearAllFolders = useCallback(async () => {
    try {
      setIsLoading(true);
      setLoadingMessage("Clearing all folders...");
      
      // Clear folders from backend
      const foldersResponse = await fetch(`/api/folders/${PROJECT_ID}`, {
        method: 'DELETE'
      });
      
      // Clear connections from backend
      const connectionsResponse = await fetch(`/api/connections/${PROJECT_ID}`, {
        method: 'DELETE'
      });
      
      if (foldersResponse.ok && connectionsResponse.ok) {
        setFolders([]);
        setConnections([]);
        setRoleFolderPermissions({});
        
        toast({
          title: "All folders cleared",
          description: "Successfully removed all folders and connections"
        });
      } else {
        throw new Error("Failed to clear folders and connections");
      }
    } catch (error) {
      toast({
        title: "Failed to clear folders",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  // Export to Excel
  const exportToExcel = useCallback(async () => {
    try {
      const response = await fetch(`/api/export-roles-excel/${PROJECT_ID}`);
      if (!response.ok) {
        throw new Error("Failed to generate Excel export");
      }
      
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `folder-hierarchy-${PROJECT_ID}-${Date.now()}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      toast({
        title: "Excel export successful",
        description: `Downloaded folder hierarchy with ${folders.length} folders`
      });
    } catch (error) {
      toast({
        title: "Export failed",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive"
      });
    }
  }, [folders.length, toast]);

  // Handle layout type changes
  const handleLayoutChange = useCallback(async (newLayoutType: 'vertical' | 'radial') => {
    const previousLayoutType = layoutType;
    setLayoutType(newLayoutType);
    
    // Auto-apply layout when switching types if we have folders
    if (folders.length > 0 && previousLayoutType !== newLayoutType) {
      try {
        setIsLoading(true);
        const layoutName = newLayoutType === 'radial' ? 'radial' : 'vertical';
        setLoadingMessage(`Switching to ${layoutName} layout...`);
        
        // Use the correct endpoint based on selected layout type
        const endpoint = newLayoutType === 'radial' 
          ? `/api/apply-collision-free-radial-layout/${PROJECT_ID}`
          : `/api/apply-vertical-layout/${PROJECT_ID}`;
        
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        });

        if (!response.ok) {
          throw new Error(`Failed to apply ${layoutName} layout`);
        }

        const result = await response.json();
        setFolders(result.folders);
        setConnections(result.connections);
        
        // Auto-fit to view after layout
        setTimeout(() => {
          setIsLoading(false);
          const event = new CustomEvent('autoFitToView');
          window.dispatchEvent(event);
        }, 500);
        
        toast({
          title: `Switched to ${layoutName} layout`,
          description: `Repositioned ${result.folders.length} folders`
        });
      } catch (error) {
        setIsLoading(false);
        toast({
          title: "Failed to switch layout",
          description: error instanceof Error ? error.message : "Please try again",
          variant: "destructive"
        });
      }
    }
  }, [layoutType, folders.length, toast]);

  const triggerFileUpload = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.zip';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        handleFileUpload(file);
      }
    };
    input.click();
  };

  return (
    <div className="flex flex-col h-screen bg-background">
      {/* Header */}
      <div className="bg-card border-b border-border shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              Folder Hierarchy Diagram
            </h1>
            <p className="text-muted-foreground mt-1">
              Create and edit interactive folder diagrams
            </p>
          </div>
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              onClick={() => setShowPerformanceDashboard(true)}
              className="flex items-center gap-2"
            >
              <Activity className="h-4 w-4" />
              Performance
            </Button>
            <Button
              variant="outline"
              onClick={() => setShowComprehensiveRoleManager(true)}
              className="flex items-center gap-2"
            >
              <Users className="h-4 w-4" />
              Role Manager
            </Button>
            <Button
              variant="outline"
              onClick={() => setShowSettingsPanel(true)}
              className="flex items-center gap-2"
            >
              <Settings className="h-4 w-4" />
              Settings
            </Button>
            <Button
              onClick={triggerFileUpload}
              className="flex items-center gap-2"
            >
              <Upload className="h-4 w-4" />
              Upload ZIP File
            </Button>
          </div>
        </div>
      </div>

      {/* Main Canvas */}
      <div className="flex-1">
        <DiagramCanvas
          projectId={PROJECT_ID}
          folders={folders}
          connections={connections}
          onFoldersChange={setFolders}
          onConnectionsChange={setConnections}
          colorScheme={currentColorScheme}
          roleEditMode={isRoleToolbarActive ? {
            isActive: true,
            onFolderClick: (folderId: number) => {
              window.dispatchEvent(new CustomEvent('roleFolderClick', {
                detail: { folderId }
              }));
            },
            getFolderAccessType: (folderId: number) => roleFolderPermissions[folderId] || null
          } : undefined}
        />
      </div>

      {/* Integrated Role Toolbar */}
      <IntegratedRoleToolbar
        isActive={isRoleToolbarActive}
        onClose={() => {
          setIsRoleToolbarActive(false);
          setEditingRole(null);
          setRoleEditMode(undefined);
          setRoleFolderPermissions({});
        }}
        folders={folders}
        projectId={PROJECT_ID}
        editingRole={editingRole}
        onRoleUpdated={() => {
          // Refresh data or handle role updates
          window.location.reload();
        }}
        onFolderClick={(folderId: number) => {
          // This will be handled by the toolbar component
          window.dispatchEvent(new CustomEvent('roleFolderClick', {
            detail: { folderId }
          }));
        }}
        getFolderAccessType={(folderId: number) => {
          return roleFolderPermissions[folderId] || null;
        }}
      />

      {/* Loading Screen */}
      <LoadingScreen
        isVisible={isLoading}
        message={loadingMessage}
        progress={loadingProgress}
      />

      {/* Performance Dashboard */}
      <PerformanceDashboard
        isVisible={showPerformanceDashboard}
        onClose={() => setShowPerformanceDashboard(false)}
      />

      {/* Comprehensive Role Testing */}
      <ComprehensiveRoleTester />

      {/* Settings Panel */}
      <SettingsPanel
        isVisible={showSettingsPanel}
        onClose={() => setShowSettingsPanel(false)}
        layoutType={layoutType}
        onLayoutChange={handleLayoutChange}
        currentColorScheme={currentColorScheme}
        onColorSchemeChange={setCurrentColorScheme}
        onClearAll={clearAllFolders}
        onApplyAutoLayout={applyAutoLayout}
        onExportExcel={exportToExcel}
        foldersCount={folders.length}
      />



      {/* Comprehensive Role Manager */}
      <ComprehensiveRoleManager
        isOpen={showComprehensiveRoleManager}
        onClose={() => setShowComprehensiveRoleManager(false)}
        folders={folders}
        projectId={PROJECT_ID}
      />

      {/* Role Creation Dialog */}
      <RoleCreationDialog
        isOpen={showRoleCreationDialog}
        onClose={() => setShowRoleCreationDialog(false)}
        onRoleCreated={(role) => {
          setEditingRole(role);
          setIsRoleToolbarActive(true);
          setRoleFolderPermissions({});
        }}
      />
    </div>
  );
}
