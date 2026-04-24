import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, Upload, Users, Settings, ZoomIn, ZoomOut, Home, Link, Zap, Target } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { RolePanel } from "./role-panel";
import { LoadingScreen } from "./loading-screen";
import { DotFolderRenderer } from "./dot-folder-renderer";
import { ConnectionRenderer } from "./connection-renderer";
import { ColorScheme } from "./color-scheme-selector";
import { applyRadialLayout } from "@shared/layout-algorithms";
import { performanceMonitor } from "@/lib/performance-monitor";
import { Folder, Connection, RolePermission } from "@shared/schema";

interface DiagramCanvasProps {
  projectId: string;
  folders: Folder[];
  connections: Connection[];
  onFoldersChange: (folders: Folder[]) => void;
  onConnectionsChange: (connections: Connection[]) => void;
  colorScheme?: ColorScheme;
  roleEditMode?: {
    isActive: boolean;
    onFolderClick: (folderId: number) => void;
    getFolderAccessType: (folderId: number) => 'read_write' | 'read_only' | 'no_access' | null;
  };
}

export function DiagramCanvas({ 
  projectId, 
  folders, 
  connections, 
  onFoldersChange, 
  onConnectionsChange,
  colorScheme,
  roleEditMode
}: DiagramCanvasProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [selectedFolder, setSelectedFolder] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [dropTarget, setDropTarget] = useState<number | null>(null);
  const [isDragOverCanvas, setIsDragOverCanvas] = useState(false);
  const [canvasTransform, setCanvasTransform] = useState({ scale: 1, x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectionStart, setSelectionStart] = useState({ x: 0, y: 0 });
  const [selectionBox, setSelectionBox] = useState({ x: 0, y: 0, width: 0, height: 0 });
  const [selectedFolders, setSelectedFolders] = useState<number[]>([]);
  
  // Simple zoom bounds without complex calculations
  const zoomBounds = useMemo(() => {
    return {
      minScale: 0.1,
      maxScale: 5,
      bounds: null
    };
  }, []);
  const [isRolePanelOpen, setIsRolePanelOpen] = useState(false);
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("");
  const [roleEditingState, setRoleEditingState] = useState<{
    isActive: boolean;
    onFolderClick: ((folderId: number) => void) | null;
    getFolderAccessType: ((folderId: number) => 'read_write' | 'read_only' | 'no_access' | null) | null;
  }>({ isActive: false, onFolderClick: null, getFolderAccessType: null });
  const { toast } = useToast();

  const { data: permissions = [] } = useQuery<RolePermission[]>({
    queryKey: ['/api/permissions', projectId],
    enabled: selectedRoleId !== null
  });

  // Role editing event listeners
  useEffect(() => {
    const handleStartRoleEditing = (event: CustomEvent) => {
      setRoleEditingState({
        isActive: true,
        onFolderClick: event.detail.onFolderClick,
        getFolderAccessType: event.detail.getFolderAccessType
      });
    };

    const handleStopRoleEditing = () => {
      setRoleEditingState({
        isActive: false,
        onFolderClick: null,
        getFolderAccessType: null
      });
    };

    window.addEventListener('startRoleEditing', handleStartRoleEditing as EventListener);
    window.addEventListener('stopRoleEditing', handleStopRoleEditing as EventListener);

    return () => {
      window.removeEventListener('startRoleEditing', handleStartRoleEditing as EventListener);
      window.removeEventListener('stopRoleEditing', handleStopRoleEditing as EventListener);
    };
  }, []);

  // Auto-fit to view listener for after ZIP upload
  useEffect(() => {
    const handleAutoFit = () => {
      if (folders.length > 0) {
        // Simple auto-fit without complex bounds calculation
        setCanvasTransform({ scale: 0.8, x: 100, y: 100 });
      }
    };

    window.addEventListener('autoFitToView', handleAutoFit);
    return () => window.removeEventListener('autoFitToView', handleAutoFit);
  }, [folders.length]);

  // Helper functions for role-based color coding
  const getFolderDepth = (folderId: number): number => {
    const visited = new Set<number>();
    
    const calculateDepth = (currentId: number): number => {
      if (visited.has(currentId)) return 0; // Prevent infinite recursion
      visited.add(currentId);
      
      const folder = folders.find(f => f.id === currentId);
      if (!folder || !folder.parentId) return 0;
      
      return 1 + calculateDepth(folder.parentId);
    };
    
    return calculateDepth(folderId);
  };

  const getFolderPermissionColor = (folderId: number) => {
    if (!selectedRoleId) {
      // Default color coding by depth when no role is selected
      const depth = getFolderDepth(folderId);
      return depth === 0 ? 'bg-blue-500' :
             depth === 1 ? 'bg-green-500' :
             depth === 2 ? 'bg-yellow-500' :
             depth === 3 ? 'bg-purple-500' :
             depth === 4 ? 'bg-pink-500' :
             'bg-indigo-500';
    }

    // Role-based color coding
    const permission = permissions.find(p => p.folderId === folderId && p.roleId === selectedRoleId);
    if (!permission) return 'bg-red-500'; // No access (default)
    
    switch (permission.permission) {
      case 'read_write':
        return 'bg-green-500'; // Green for read/write
      case 'read_only':
        return 'bg-yellow-500'; // Yellow for read-only
      case 'no_access':
        return 'bg-red-500'; // Red for no access
      default:
        return 'bg-red-500';
    }
  };

  const getFolderBorderColor = (folderId: number) => {
    if (!selectedRoleId) return 'border-gray-300';
    
    const permission = permissions.find(p => p.folderId === folderId && p.roleId === selectedRoleId);
    if (!permission) return 'border-red-500';
    
    switch (permission.permission) {
      case 'read_write':
        return 'border-green-600';
      case 'read_only':
        return 'border-yellow-600';
      case 'no_access':
        return 'border-red-600';
      default:
        return 'border-red-600';
    }
  };

  // Add new folder
  const addFolder = async (x: number = 300, y: number = 200) => {
    try {
      const res = await apiRequest("POST", `/api/folders`, {
        name: `New Folder ${folders.length + 1}`,
        x,
        y,
        parentId: null,
        isRoot: folders.length === 0,
        projectId
      });
      const folder = await res.json();
      onFoldersChange([...folders, folder]);
      toast({ title: "Folder added successfully" });
    } catch (error) {
      toast({ title: "Failed to add folder", variant: "destructive" });
    }
  };

  // Delete folder and all its children
  const deleteFolder = async (folderId: number) => {
    try {
      await apiRequest("DELETE", `/api/folders/${folderId}`);
      
      // Get all deleted folder IDs (parent + children)
      const getAllChildren = (id: number): number[] => {
        const children: number[] = [];
        folders.forEach(f => {
          if (f.parentId === id) {
            children.push(f.id);
            children.push(...getAllChildren(f.id));
          }
        });
        return children;
      };
      
      const deletedIds = [folderId, ...getAllChildren(folderId)];
      
      const updatedFolders = folders.filter(f => !deletedIds.includes(f.id));
      const updatedConnections = connections.filter(c => 
        !deletedIds.includes(c.fromFolderId) && !deletedIds.includes(c.toFolderId)
      );
      
      onFoldersChange(updatedFolders);
      onConnectionsChange(updatedConnections);
      setSelectedFolder(null);
      toast({ title: "Folder and children deleted successfully" });
    } catch (error) {
      toast({ title: "Failed to delete folder", variant: "destructive" });
    }
  };

  // Update folder position
  const updateFolderPosition = async (folderId: number, x: number, y: number) => {
    try {
      const res = await apiRequest("PATCH", `/api/folders/${folderId}`, { x, y });
      const updatedFolder = await res.json();
      const updatedFolders = folders.map(f => 
        f.id === folderId ? { ...f, x, y } : f
      );
      onFoldersChange(updatedFolders);
    } catch (error) {
      console.error("Failed to update folder position:", error);
    }
  };

  // Make folder a child of another folder with proper hierarchy management
  const makeChildOf = async (childId: number, newParentId: number) => {
    try {
      // Prevent circular references
      const isDescendant = (parentId: number, potentialChildId: number): boolean => {
        const parent = folders.find(f => f.id === parentId);
        if (!parent) return false;
        if (parent.parentId === potentialChildId) return true;
        if (parent.parentId) return isDescendant(parent.parentId, potentialChildId);
        return false;
      };
      
      if (isDescendant(newParentId, childId)) {
        toast({ title: "Cannot create circular reference", variant: "destructive" });
        return;
      }
      
      // Update the folder's parent on server
      await apiRequest("PATCH", `/api/folders/${childId}`, { 
        parentId: newParentId 
      });
      
      // Get all descendants of the moved folder
      const getAllDescendants = (id: number): number[] => {
        const descendants: number[] = [];
        folders.forEach(f => {
          if (f.parentId === id) {
            descendants.push(f.id);
            descendants.push(...getAllDescendants(f.id));
          }
        });
        return descendants;
      };
      
      const descendants = getAllDescendants(childId);
      console.log(`Moving folder ${childId} with ${descendants.length} descendants to parent ${newParentId}`);
      
      // Update local state immediately for responsive UI
      const updatedFolders = folders.map(f => {
        if (f.id === childId) {
          return { ...f, parentId: newParentId };
        }
        return f;
      });
      
      onFoldersChange(updatedFolders);
      
      // Create new connection between parent and child
      await createConnection(newParentId, childId);
      
      toast({ 
        title: `Folder moved successfully`, 
        description: `${descendants.length > 0 ? `${descendants.length} child folders also moved` : ''}`
      });
      
    } catch (error) {
      console.error("Failed to move folder:", error);
      toast({ title: "Failed to move folder", variant: "destructive" });
    }
  };

  // Handle mouse events for dragging - prevent root folder movement
  const handleMouseDown = (e: React.MouseEvent, folderId: number) => {
    e.preventDefault();
    e.stopPropagation(); // Prevent canvas selection from triggering
    
    // Handle role editing mode
    if (roleEditMode?.isActive && roleEditMode?.onFolderClick) {
      roleEditMode.onFolderClick(folderId);
      // Dispatch event for the integrated role editor
      window.dispatchEvent(new CustomEvent('roleFolderClick', {
        detail: { folderId }
      }));
      return;
    }
    
    const folder = folders.find(f => f.id === folderId);
    
    // Clear multi-selection when clicking individual folder
    setSelectedFolders([folderId]);
    setSelectedFolder(folderId);
    
    // Prevent dragging root folders - they should stay at (0,0)
    if (folder?.isRoot || (folder?.x === 0 && folder?.y === 0)) {
      return;
    }
    
    setIsDragging(true);
    
    if (folder) {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (rect) {
        // Account for canvas transform when calculating drag offset
        const mouseX = (e.clientX - rect.left - canvasTransform.x) / canvasTransform.scale;
        const mouseY = (e.clientY - rect.top - canvasTransform.y) / canvasTransform.scale;
        setDragOffset({
          x: mouseX - folder.x,
          y: mouseY - folder.y
        });
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging && selectedFolder && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      // Account for canvas transform when calculating position
      const x = (e.clientX - rect.left - canvasTransform.x) / canvasTransform.scale - dragOffset.x;
      const y = (e.clientY - rect.top - canvasTransform.y) / canvasTransform.scale - dragOffset.y;
      
      // Check for drop targets
      const mouseX = e.clientX;
      const mouseY = e.clientY;
      const elementBelow = document.elementFromPoint(mouseX, mouseY);
      const targetFolderElement = elementBelow?.closest('[data-folder-id]');
      
      if (targetFolderElement) {
        const targetId = parseInt(targetFolderElement.getAttribute('data-folder-id') || '0');
        if (targetId !== selectedFolder && !selectedFolders.includes(targetId) && targetId !== 0) {
          setDropTarget(targetId);
        } else {
          setDropTarget(null);
        }
      } else {
        setDropTarget(null);
      }
      
      // Handle bulk movement for multiple selected folders
      if (selectedFolders.length > 1) {
        const primaryFolder = folders.find(f => f.id === selectedFolder);
        if (primaryFolder) {
          const deltaX = x - primaryFolder.x;
          const deltaY = y - primaryFolder.y;
          
          // Update positions for all selected folders
          const updatedFolders = folders.map(f => {
            if (selectedFolders.includes(f.id)) {
              return { ...f, x: f.x + deltaX, y: f.y + deltaY };
            }
            return f;
          });
          onFoldersChange(updatedFolders);
        }
      } else {
        // Single folder movement
        const updatedFolders = folders.map(f => 
          f.id === selectedFolder ? { ...f, x, y } : f
        );
        onFoldersChange(updatedFolders);
      }
    }
  };

  const handleMouseUp = () => {
    if (isDragging && selectedFolder) {
      // Handle bulk position updates for all selected folders
      if (selectedFolders.length > 1) {
        // Update positions for all selected folders
        selectedFolders.forEach(folderId => {
          const folder = folders.find(f => f.id === folderId);
          if (folder) {
            updateFolderPosition(folderId, folder.x, folder.y);
          }
        });
      } else {
        const folder = folders.find(f => f.id === selectedFolder);
        if (folder) {
          // Check if dropped on another folder
          if (dropTarget && dropTarget !== selectedFolder) {
            makeChildOf(selectedFolder, dropTarget);
          } else {
            updateFolderPosition(selectedFolder, folder.x, folder.y);
          }
        }
      }
    }
    setIsDragging(false);
    setDropTarget(null);
  };

  // Handle canvas click to add folder or deselect
  const handleCanvasClick = (e: React.MouseEvent) => {
    if (e.target === canvasRef.current) {
      if (folders.length === 0) {
        // Add folder when no folders exist
        const rect = canvasRef.current.getBoundingClientRect();
        const x = (e.clientX - rect.left - canvasTransform.x) / canvasTransform.scale;
        const y = (e.clientY - rect.top - canvasTransform.y) / canvasTransform.scale;
        addFolder(x, y);
      } else {
        // Deselect folders when clicking on empty canvas
        setSelectedFolder(null);
        setSelectedFolders([]);
      }
    }
  };

  // Handle canvas interactions - selection on press+drag, no panning with mouse
  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    // Only start selection if clicking directly on the canvas container background
    const target = e.target as HTMLElement;
    if (target === canvasRef.current || target.className?.includes('canvas-background')) {
      e.preventDefault();
      setIsSelecting(true);
      const rect = canvasRef.current?.getBoundingClientRect();
      if (rect) {
        const startX = e.clientX - rect.left;
        const startY = e.clientY - rect.top;
        setSelectionStart({ x: startX, y: startY });
        setSelectionBox({ x: startX, y: startY, width: 0, height: 0 });
      }
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (isSelecting && canvasRef.current) {
      // Update selection box
      const rect = canvasRef.current.getBoundingClientRect();
      const currentX = e.clientX - rect.left;
      const currentY = e.clientY - rect.top;
      
      setSelectionBox({
        x: Math.min(selectionStart.x, currentX),
        y: Math.min(selectionStart.y, currentY),
        width: Math.abs(currentX - selectionStart.x),
        height: Math.abs(currentY - selectionStart.y)
      });
    } else {
      handleMouseMove(e);
    }
  };

  const handleCanvasMouseUp = () => {
    if (isSelecting) {
      // Complete selection - find folders within selection box
      const selectedIds: number[] = [];
      
      folders.forEach(folder => {
        // Convert folder position to screen coordinates
        const folderScreenX = folder.x * canvasTransform.scale + canvasTransform.x;
        const folderScreenY = folder.y * canvasTransform.scale + canvasTransform.y;
        
        // Check if folder is within selection box (with folder size consideration)
        const folderSize = 60; // Half folder width/height
        if (folderScreenX + folderSize >= selectionBox.x &&
            folderScreenX - folderSize <= selectionBox.x + selectionBox.width &&
            folderScreenY + folderSize >= selectionBox.y &&
            folderScreenY - folderSize <= selectionBox.y + selectionBox.height) {
          selectedIds.push(folder.id);
        }
      });
      
      setSelectedFolders(selectedIds);
      if (selectedIds.length > 0) {
        setSelectedFolder(selectedIds[0]); // Set first as primary selection
      }
      
      setIsSelecting(false);
      setSelectionBox({ x: 0, y: 0, width: 0, height: 0 });
    }
    handleMouseUp();
  };

  // Handle wheel events with proper trackpad gesture support and prevent system zoom
  const handleWheel = (e: React.WheelEvent) => {
    if (folders.length === 0) return;

    // Always prevent default to stop system zoom when cursor is on canvas
    e.preventDefault();
    e.stopPropagation();
    
    // Detect pinch gesture (ctrlKey indicates zoom gesture on most trackpads)
    const isPinchZoom = e.ctrlKey;
    
    if (isPinchZoom) {
      // Pinch to zoom - only zoom canvas, not system
      const delta = e.deltaY > 0 ? 0.9 : 1.1;
      const newScale = Math.min(
        Math.max(zoomBounds.minScale, canvasTransform.scale * delta), 
        zoomBounds.maxScale
      );
      
      if (Math.abs(newScale - canvasTransform.scale) < 0.001) return;
      
      const rect = canvasRef.current?.getBoundingClientRect();
      if (rect) {
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        
        setCanvasTransform(prev => ({
          scale: newScale,
          x: mouseX - (mouseX - prev.x) * (newScale / prev.scale),
          y: mouseY - (mouseY - prev.y) * (newScale / prev.scale)
        }));
      }
    } else {
      // Two-finger scroll for panning
      const panSpeed = 1.5;
      setCanvasTransform(prev => ({
        ...prev,
        x: prev.x - e.deltaX * panSpeed,
        y: prev.y - e.deltaY * panSpeed
      }));
    }
  };

  // Handle drag and drop for ZIP files
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOverCanvas(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOverCanvas(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOverCanvas(false);
    
    const files = Array.from(e.dataTransfer.files);
    const zipFile = files.find(file => file.name.endsWith('.zip'));
    
    if (zipFile) {
      setIsLoading(true);
      setLoadingMessage(`Processing ${zipFile.name}...`);
      
      try {
        // Import the ZIP processing function
        const { processZipToFolders } = await import("@/lib/zip-to-folders");
        const result = await processZipToFolders(zipFile, projectId);
        
        setLoadingMessage("Organizing layout...");
        
        // Apply automatic layout to organize folders properly
        const layout = applyRadialLayout(result.folders);
        const coordMap = new Map(layout.nodes.map(n => [n.id, { x: n.x, y: n.y }]));
        const organizedFolders = result.folders.map(f => ({
          ...f,
          ...(coordMap.get(f.id) ?? {}),
        }));
        
        onFoldersChange(organizedFolders);
        onConnectionsChange(result.connections);
        
        // Auto-center the uploaded diagram after processing
        setTimeout(() => {
          const canvasRect = canvasRef.current?.getBoundingClientRect();
          if (canvasRect) {
            setCanvasTransform({ 
              scale: 1, 
              x: canvasRect.width / 2, 
              y: canvasRect.height / 2 
            });
          }
        }, 100);
        
        toast({
          title: "ZIP file processed successfully",
          description: `Created ${result.folders.length} folders with automatic layout`
        });
      } catch (error) {
        console.error('ZIP processing error:', error);
        toast({
          title: "Failed to process ZIP file",
          description: "Please try again with a valid ZIP file",
          variant: "destructive"
        });
      } finally {
        setIsLoading(false);
        setLoadingMessage("");
      }
    } else {
      toast({
        title: "Invalid file type",
        description: "Please drop a ZIP file",
        variant: "destructive"
      });
    }
  };

  // Remove duplicate - using the one defined earlier

  // Get color based on folder depth
  const getFolderColor = (folderId: number): string => {
    const depth = getFolderDepth(folderId);
    const colors = [
      'bg-blue-100 border-blue-300',      // Root (depth 0)
      'bg-green-100 border-green-300',    // Level 1
      'bg-yellow-100 border-yellow-300',  // Level 2
      'bg-purple-100 border-purple-300',  // Level 3
      'bg-pink-100 border-pink-300',      // Level 4
      'bg-indigo-100 border-indigo-300',  // Level 5+
    ];
    return colors[Math.min(depth, colors.length - 1)];
  };

  // Create connection between folders
  const createConnection = async (fromId: number, toId: number) => {
    try {
      const res = await apiRequest("POST", `/api/connections`, {
        fromFolderId: fromId,
        toFolderId: toId,
        projectId
      });
      const connection = await res.json();
      onConnectionsChange([...connections, connection]);
    } catch (error) {
      console.error("Failed to create connection:", error);
    }
  };

  // Manual connection creation function for better control
  const createConnectionsManually = async () => {
    const existingConnections = new Set(
      connections.map(c => `${c.fromFolderId}-${c.toFolderId}`)
    );

    const missingConnections = folders
      .filter(folder => folder.parentId && !existingConnections.has(`${folder.parentId}-${folder.id}`))
      .map(folder => ({
        fromFolderId: folder.parentId!,
        toFolderId: folder.id,
        projectId
      }));

    if (missingConnections.length > 0) {
      setIsLoading(true);
      setLoadingMessage(`Creating ${missingConnections.length} connections...`);
      
      try {
        // Create connections in batches
        const batchSize = 5;
        for (let i = 0; i < missingConnections.length; i += batchSize) {
          const batch = missingConnections.slice(i, i + batchSize);
          const newConnections = await Promise.all(
            batch.map(async (conn) => {
              const res = await apiRequest("POST", `/api/connections`, conn);
              return res.json();
            })
          );
          
          onConnectionsChange([...connections, ...newConnections]);
          setLoadingMessage(`Created ${Math.min(i + batchSize, missingConnections.length)} of ${missingConnections.length} connections...`);
          
          // Small delay between batches
          await new Promise(resolve => setTimeout(resolve, 100));
        }
        
        toast({ title: `Created ${missingConnections.length} connections successfully` });
      } catch (error) {
        console.error("Failed to create connections:", error);
        toast({ title: "Failed to create connections", variant: "destructive" });
      } finally {
        setIsLoading(false);
      }
    }
  };

  // Clear all folders and connections using efficient bulk API
  const clearAll = async () => {
    setIsLoading(true);
    setLoadingMessage("Clearing all data...");
    
    try {
      const res = await apiRequest("DELETE", `/api/projects/${projectId}/clear`);
      const result = await res.json();
      
      // Clear local state
      onFoldersChange([]);
      onConnectionsChange([]);
      setSelectedFolder(null);
      setSelectedRoleId(null);
      
      toast({ 
        title: "All data cleared successfully", 
        description: `Removed ${result.deleted.folders} folders and ${result.deleted.connections} connections`
      });
    } catch (error) {
      console.error("Failed to clear all data:", error);
      toast({ title: "Failed to clear all data", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  // Clear only connections, keep folders
  const clearConnections = async () => {
    setIsLoading(true);
    setLoadingMessage("Clearing all connections...");
    
    try {
      await Promise.all(
        connections.map(connection => 
          apiRequest("DELETE", `/api/connections/${connection.id}`)
        )
      );
      
      onConnectionsChange([]);
      toast({ title: `Cleared ${connections.length} connections successfully` });
    } catch (error) {
      console.error("Failed to clear connections:", error);
      toast({ title: "Failed to clear connections", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  // Temporarily disable automatic connection creation to fix performance
  // We'll implement a manual "Auto-connect" button instead
  /* 
  useEffect(() => {
    const existingConnections = new Set(
      connections.map(c => `${c.fromFolderId}-${c.toFolderId}`)
    );

    const missingConnections = folders
      .filter(folder => folder.parentId && !existingConnections.has(`${folder.parentId}-${folder.id}`))
      .map(folder => ({
        fromFolderId: folder.parentId!,
        toFolderId: folder.id,
        projectId
      }));

    if (missingConnections.length > 0) {
      createConnectionsBatch(missingConnections);
    }
  }, [folders.length]);
  */

  // Render arrows between connected folders with proper positioning
  const renderConnections = () => {
    if (folders.length === 0) return null;

    const minX = Math.min(...folders.map(f => f.x), 0);
    const minY = Math.min(...folders.map(f => f.y), 0);

    return connections.map(connection => {
      const fromFolder = folders.find(f => f.id === connection.fromFolderId);
      const toFolder = folders.find(f => f.id === connection.toFolderId);
      
      if (!fromFolder || !toFolder) return null;

      // Adjust coordinates relative to SVG positioning
      const x1 = fromFolder.x - minX + 200; // Center of folder box
      const y1 = fromFolder.y - minY + 200;
      const x2 = toFolder.x - minX + 200;
      const y2 = toFolder.y - minY + 200;

      return (
        <g key={connection.id}>
          <line
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="#64748b"
            strokeWidth="2"
            markerEnd="url(#arrowhead)"
          />
        </g>
      );
    });
  };

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center gap-2 p-4 border-b" style={{ backgroundColor: 'var(--nav-background)' }}>
        <Button
          onClick={() => addFolder()}
          className="flex items-center gap-2"
        >
          <Plus className="h-4 w-4" />
          Add Folder
        </Button>
        
        <Button
          onClick={() => setIsRolePanelOpen(!isRolePanelOpen)}
          variant={isRolePanelOpen ? "default" : "outline"}
          className="flex items-center gap-2"
        >
          <Users className="h-4 w-4" />
          Roles
        </Button>
        
        <Button
          onClick={async () => {
            setIsLoading(true);
            setLoadingMessage("Applying intelligent layout optimization...");
            
            try {
              // Use collision-free radial layout for all optimizations
              const endpoint = `/api/apply-collision-free-radial-layout/${projectId}`;
              
              const res = await apiRequest("POST", endpoint);
              const { folders: optimizedFolders, connections: optimizedConnections } = await res.json();
              
              onFoldersChange(optimizedFolders);
              onConnectionsChange(optimizedConnections);
              
              toast({
                title: "Layout optimization complete",
                description: "Applied collision-free radial layout with optimal spacing"
              });
            } catch (error) {
              toast({ 
                title: "Layout optimization failed", 
                variant: "destructive",
                description: "Please try again or check console for details"
              });
            } finally {
              setIsLoading(false);
            }
          }}
          variant="outline"
          className="flex items-center gap-2"
          title="Automatically optimize current layout"
        >
          <Zap className="h-4 w-4" />
          Auto Layout
        </Button>
        
        {/* Multi-Selection Status */}
        {selectedFolders.length > 1 && (
          <div className="flex items-center gap-2 px-3 py-2 rounded border text-sm" style={{ 
            backgroundColor: 'var(--accent)', 
            color: 'var(--accent-foreground)',
            borderColor: 'var(--border)'
          }}>
            <Users className="h-4 w-4" />
            {selectedFolders.length} folders selected
          </div>
        )}

        {selectedFolder && (
          <Button
            onClick={() => deleteFolder(selectedFolder)}
            variant="destructive"
            className="flex items-center gap-2"
          >
            <Trash2 className="h-4 w-4" />
            {selectedFolders.length > 1 ? `Delete ${selectedFolders.length} Selected` : 'Delete Selected'}
          </Button>
        )}
      </div>

      {/* Canvas */}
      <div className="flex-1 relative overflow-hidden" style={{ backgroundColor: 'var(--canvas-background)' }}>
        <div
          ref={canvasRef}
          className={`w-full h-full relative transition-colors overflow-hidden canvas-background ${
            isDragOverCanvas ? 'bg-blue-50 border-2 border-dashed border-blue-400' : ''
          } ${isPanning ? 'cursor-grabbing' : folders.length === 0 ? 'cursor-crosshair' : 'cursor-grab'}`}
          onMouseDown={handleCanvasMouseDown}
          onMouseMove={handleCanvasMouseMove}
          onMouseUp={handleCanvasMouseUp}
          onMouseLeave={handleCanvasMouseUp}
          onClick={handleCanvasClick}
          onWheel={handleWheel}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {/* Transformable content container */}
          <div
            style={{
              transform: `translate(${canvasTransform.x}px, ${canvasTransform.y}px) scale(${canvasTransform.scale})`,
              transformOrigin: '0 0',
              position: 'absolute',
              width: '100%',
              height: '100%'
            }}
          >
            {/* Connection Lines */}
            <ConnectionRenderer
              connections={connections}
              folders={folders}
              canvasTransform={{ scale: 1, x: 0, y: 0 }}
            />

            {/* Dot-based Folder Rendering */}
            <DotFolderRenderer
              folders={folders}
              selectedFolder={selectedFolder}
              dropTarget={dropTarget}
              canvasTransform={{ scale: 1, x: 0, y: 0 }}
              onMouseDown={handleMouseDown}
              onContextMenu={(e, folderId) => {
                e.preventDefault();
                setSelectedFolder(folderId);
              }}
              getFolderColor={getFolderColor}
              getFolderDepth={getFolderDepth}
              colorScheme={colorScheme}
              roleEditMode={roleEditMode}
            />

            {/* Multi-Selection Visual Highlights for Dots */}
            {selectedFolders.length > 1 && selectedFolders.map(folderId => {
              const folder = folders.find(f => f.id === folderId);
              if (!folder || folder.id === selectedFolder) return null;
              
              return (
                <div
                  key={`selection-${folderId}`}
                  className="absolute pointer-events-none border-2 border-blue-400 bg-blue-200 bg-opacity-20 rounded-full"
                  style={{
                    left: folder.x - 8,
                    top: folder.y - 8,
                    width: 16,
                    height: 16,
                    zIndex: 5
                  }}
                />
              );
            })}

            {/* Selection Box Overlay */}
            {isSelecting && selectionBox.width > 0 && selectionBox.height > 0 && (
              <div
                className="absolute pointer-events-none border-2 border-blue-500 bg-blue-100 bg-opacity-20 z-50"
                style={{
                  left: selectionBox.x,
                  top: selectionBox.y,
                  width: selectionBox.width,
                  height: selectionBox.height,
                }}
              />
            )}

          {folders.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center text-gray-500">
              <div className="text-center">
                <Upload className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                <p className="text-lg font-medium">Drag & drop a ZIP file here to get started</p>
                <p className="text-sm">Or click anywhere to add your first folder</p>
                <div className="mt-4 text-xs text-gray-400">
                  <p>Features:</p>
                  <p>• Drag folders into other folders to make them children</p>
                  <p>• Color coding by folder depth level</p>
                  <p>• Automatic deletion of children when parent is deleted</p>
                </div>
              </div>
            </div>
          )}
          </div>

          {/* Control Panel */}
          <div className="absolute top-4 right-4 flex flex-col gap-3 rounded-lg shadow-lg border p-4 z-30 min-w-[140px]" style={{ backgroundColor: 'var(--panel-background)' }}>
            {/* Clear All button */}
            <Button
              onClick={clearAll}
              size="sm"
              variant="destructive"
              className="flex items-center gap-2 text-xs w-full justify-start"
              disabled={isLoading}
              title="Clear all folders and connections"
            >
              <Trash2 className="h-3 w-3" />
              Clear All
            </Button>
            
            {/* Zoom Controls Section */}
            <div className="border-t pt-3">
              <div className="text-xs font-medium mb-2" style={{ color: 'var(--foreground)' }}>Zoom Controls</div>
              
              {/* Zoom In/Out Buttons */}
              <div className="flex items-center gap-1 mb-2">
                <button
                  onClick={() => setCanvasTransform(prev => ({ 
                    ...prev, 
                    scale: Math.min(prev.scale * 1.2, zoomBounds.maxScale) 
                  }))}
                  disabled={folders.length === 0 || canvasTransform.scale >= zoomBounds.maxScale}
                  className="flex-1 h-8 flex items-center justify-center rounded border text-sm font-medium transition-colors disabled:cursor-not-allowed"
                  style={{ 
                    backgroundColor: folders.length === 0 || canvasTransform.scale >= zoomBounds.maxScale ? 'var(--muted)' : 'var(--secondary)',
                    color: folders.length === 0 || canvasTransform.scale >= zoomBounds.maxScale ? 'var(--muted-foreground)' : 'var(--secondary-foreground)',
                    borderColor: 'var(--border)'
                  }}
                  title={folders.length === 0 ? "Add folders to enable zoom" : "Zoom in"}
                >
                  <ZoomIn className="h-3 w-3" />
                </button>
                <button
                  onClick={() => setCanvasTransform(prev => ({ 
                    ...prev, 
                    scale: Math.max(prev.scale * 0.8, zoomBounds.minScale) 
                  }))}
                  disabled={folders.length === 0 || canvasTransform.scale <= zoomBounds.minScale}
                  className="flex-1 h-8 flex items-center justify-center rounded border text-sm font-medium transition-colors disabled:cursor-not-allowed"
                  style={{ 
                    backgroundColor: folders.length === 0 || canvasTransform.scale <= zoomBounds.minScale ? 'var(--muted)' : 'var(--secondary)',
                    color: folders.length === 0 || canvasTransform.scale <= zoomBounds.minScale ? 'var(--muted-foreground)' : 'var(--secondary-foreground)',
                    borderColor: 'var(--border)'
                  }}
                  title={folders.length === 0 ? "Add folders to enable zoom" : "Zoom out"}
                >
                  <ZoomOut className="h-3 w-3" />
                </button>
              </div>

              {/* Zoom Level Display */}
              <div className="text-xs text-center rounded px-2 py-1 mb-2" style={{ 
                backgroundColor: 'var(--muted)', 
                color: 'var(--muted-foreground)' 
              }}>
                {Math.round(canvasTransform.scale * 100)}%
              </div>

              {/* Fit to View Button */}
              <button
                onClick={() => {
                  // Simple fit-to-view
                  setCanvasTransform({ scale: 1, x: 0, y: 0 });
                }}
                disabled={folders.length === 0}
                className="w-full h-8 flex items-center justify-center gap-2 rounded border text-xs font-medium transition-colors disabled:cursor-not-allowed"
                style={{ 
                  backgroundColor: folders.length === 0 ? 'var(--muted)' : 'var(--accent)',
                  color: folders.length === 0 ? 'var(--muted-foreground)' : 'var(--accent-foreground)',
                  borderColor: 'var(--border)'
                }}
                title={folders.length === 0 ? "Add folders to enable fit to view" : "Fit to view"}
              >
                <Home className="h-3 w-3" />
                Fit to View
              </button>

              {/* Center Button - Go to Root at (0,0) */}
              <button
                onClick={() => {
                  // Find the root folder (the one at 0,0 or marked as root)
                  const rootFolder = folders.find(f => f.isRoot || (f.x === 0 && f.y === 0));
                  const canvasRect = canvasRef.current?.getBoundingClientRect();
                  
                  if (canvasRect && rootFolder) {
                    // Center the view on the root folder at (0,0)
                    const x = canvasRect.width / 2 - (rootFolder.x * canvasTransform.scale);
                    const y = canvasRect.height / 2 - (rootFolder.y * canvasTransform.scale);
                    setCanvasTransform(prev => ({ ...prev, x, y }));
                  } else if (canvasRect) {
                    // If no root found, center on (0,0) coordinate
                    const x = canvasRect.width / 2;
                    const y = canvasRect.height / 2;
                    setCanvasTransform(prev => ({ ...prev, x, y }));
                  }
                }}
                disabled={folders.length === 0}
                className="w-full h-8 flex items-center justify-center gap-2 rounded border text-xs font-medium transition-colors disabled:cursor-not-allowed"
                style={{ 
                  backgroundColor: folders.length === 0 ? 'var(--muted)' : 'var(--secondary)',
                  color: folders.length === 0 ? 'var(--muted-foreground)' : 'var(--secondary-foreground)',
                  borderColor: 'var(--border)'
                }}
                title={folders.length === 0 ? "Add folders to enable center" : "Center on root directory at (0,0)"}
              >
                <Target className="h-3 w-3" />
                Center
              </button>
            </div>
          </div>
        </div>

        {/* Role Panel */}
        <RolePanel
          isOpen={isRolePanelOpen}
          onClose={() => setIsRolePanelOpen(false)}
          folders={folders}
          projectId={projectId}
          selectedRoleId={selectedRoleId}
          onRoleSelect={setSelectedRoleId}
        />

        {/* Loading Screen */}
        <LoadingScreen 
          isVisible={isLoading} 
          message={loadingMessage} 
        />
      </div>
    </div>
  );
}