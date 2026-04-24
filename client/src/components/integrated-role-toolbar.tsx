import { useState, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CheckCircle2, Eye, XCircle, Save, X, Download } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { Role, Folder } from '@shared/schema';
import { queryClient } from '@/lib/queryClient';

export type AccessType = 'read_write' | 'read_only' | 'no_access';

interface FolderPermissions {
  [folderId: number]: AccessType;
}

interface IntegratedRoleToolbarProps {
  isActive: boolean;
  onClose: () => void;
  folders: Folder[];
  projectId: string;
  editingRole?: Role | null;
  onRoleUpdated: () => void;
  onFolderClick: (folderId: number) => void;
  getFolderAccessType: (folderId: number) => AccessType | null;
}

export function IntegratedRoleToolbar({
  isActive,
  onClose,
  folders,
  projectId,
  editingRole,
  onRoleUpdated,
  onFolderClick,
  getFolderAccessType
}: IntegratedRoleToolbarProps) {
  const [selectedAccessType, setSelectedAccessType] = useState<AccessType>('read_write');
  const [permissions, setPermissions] = useState<FolderPermissions>({});
  const [roleName, setRoleName] = useState('');
  const [roleDescription, setRoleDescription] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  // Permission counts for display
  const permissionCounts = {
    read_write: Object.values(permissions).filter(p => p === 'read_write').length,
    read_only: Object.values(permissions).filter(p => p === 'read_only').length,
    no_access: Object.values(permissions).filter(p => p === 'no_access').length
  };

  // Load existing role data when editing
  useEffect(() => {
    if (editingRole) {
      setRoleName(editingRole.name);
      setRoleDescription(editingRole.description || '');
      loadRolePermissions(editingRole.id);
    } else {
      setRoleName('');
      setRoleDescription('');
      setPermissions({});
    }
  }, [editingRole]);

  const loadRolePermissions = async (roleId: number) => {
    try {
      const response = await fetch(`/api/roles/${roleId}/permissions`);
      if (!response.ok) throw new Error('Failed to load permissions');
      const rolePermissions = await response.json();
      const permissionMap: FolderPermissions = {};
      rolePermissions.forEach((rp: any) => {
        permissionMap[rp.folderId] = rp.permission as AccessType;
      });
      setPermissions(permissionMap);
    } catch (error) {
      console.error('Failed to load role permissions:', error);
    }
  };

  const handleFolderClickInternal = useCallback((folderId: number) => {
    const newPermissions = {
      ...permissions,
      [folderId]: selectedAccessType
    };
    setPermissions(newPermissions);
    
    // Notify parent component to update the permission state
    window.dispatchEvent(new CustomEvent('rolePermissionUpdate', {
      detail: { 
        folderId, 
        permission: selectedAccessType,
        allPermissions: newPermissions
      }
    }));
    
    onFolderClick(folderId);
  }, [selectedAccessType, permissions, onFolderClick]);

  const handleSave = async () => {
    if (!roleName.trim()) {
      toast({
        title: "Role name required",
        description: "Please enter a name for this role",
        variant: "destructive"
      });
      return;
    }

    setIsSaving(true);
    try {
      let role: Role;
      
      if (editingRole) {
        // Update existing role
        const response = await fetch(`/api/roles/${editingRole.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: roleName,
            description: roleDescription
          })
        });
        if (!response.ok) throw new Error('Failed to update role');
        role = await response.json();
      } else {
        // Create new role
        const response = await fetch('/api/roles', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: roleName,
            description: roleDescription
          })
        });
        if (!response.ok) throw new Error('Failed to create role');
        role = await response.json();
      }

      // Save permissions
      const permissionsList = Object.entries(permissions).map(([folderId, permission]) => ({
        folderId: parseInt(folderId),
        permission,
        projectId
      }));

      const permResponse = await fetch(`/api/roles/${role.id}/permissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ permissions: permissionsList })
      });
      if (!permResponse.ok) throw new Error('Failed to save permissions');

      toast({
        title: "Role saved successfully",
        description: `Role "${roleName}" has been ${editingRole ? 'updated' : 'created'} with ${Object.keys(permissions).length} folder permissions`
      });

      // Invalidate queries and notify parent
      queryClient.invalidateQueries({ queryKey: ['/api/roles'] });
      onRoleUpdated();
      onClose();
    } catch (error) {
      toast({
        title: "Failed to save role",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive"
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportRoles = async () => {
    try {
      const response = await fetch(`/api/export-roles-excel/${projectId}`);
      if (!response.ok) throw new Error('Export failed');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `roles-export-${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "Export successful",
        description: "Roles have been exported to Excel format"
      });
    } catch (error) {
      toast({
        title: "Export failed",
        description: "Failed to export roles to Excel",
        variant: "destructive"
      });
    }
  };

  // Access type configurations
  const accessTypes = [
    {
      type: 'read_write' as AccessType,
      label: 'Read & Write',
      icon: CheckCircle2,
      bgColor: 'bg-green-500',
      textColor: 'text-white',
      color: '#10b981'
    },
    {
      type: 'read_only' as AccessType,
      label: 'Read Only',
      icon: Eye,
      bgColor: 'bg-yellow-500',
      textColor: 'text-white',
      color: '#f59e0b'
    },
    {
      type: 'no_access' as AccessType,
      label: 'No Access',
      icon: XCircle,
      bgColor: 'bg-red-500',
      textColor: 'text-white',
      color: '#ef4444'
    }
  ];

  // Listen for folder clicks and update permissions
  useEffect(() => {
    if (!isActive) return;

    const handleFolderClickEvent = (event: CustomEvent) => {
      const folderId = event.detail?.folderId;
      if (folderId) {
        handleFolderClickInternal(folderId);
      }
    };

    window.addEventListener('roleFolderClick', handleFolderClickEvent as EventListener);
    return () => {
      window.removeEventListener('roleFolderClick', handleFolderClickEvent as EventListener);
    };
  }, [isActive, handleFolderClickInternal]);

  if (!isActive) return null;

  return (
    <div className="fixed top-0 left-0 right-0 bg-white border-b-2 border-gray-200 shadow-lg z-50 p-4" data-testid="integrated-role-toolbar">
      <div className="max-w-7xl mx-auto">
        {/* Role Info Section */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-4">
            <div>
              <Input
                value={roleName}
                onChange={(e) => setRoleName(e.target.value)}
                placeholder="Role name..."
                className="w-48"
              />
            </div>
            <div>
              <Input
                value={roleDescription}
                onChange={(e) => setRoleDescription(e.target.value)}
                placeholder="Role description..."
                className="w-64"
              />
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <Button
              onClick={handleExportRoles}
              variant="outline"
              size="sm"
            >
              <Download className="w-4 h-4 mr-2" />
              Export All
            </Button>
            <Button
              onClick={handleSave}
              disabled={isSaving}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              <Save className="w-4 h-4 mr-2" />
              {isSaving ? 'Saving...' : 'Save Role'}
            </Button>
            <Button onClick={onClose} variant="outline" size="sm">
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Access Type Toggles */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <span className="text-sm font-medium text-gray-700">Click folders to assign permissions:</span>
            <div className="flex space-x-3">
              {accessTypes.map(({ type, label, icon: Icon, bgColor, textColor }) => (
                <Button
                  key={type}
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedAccessType(type)}
                  className={cn(
                    "flex items-center space-x-2 border-2 transition-all",
                    selectedAccessType === type
                      ? `${bgColor} border-transparent ${textColor}`
                      : `${bgColor} border-transparent ${textColor} opacity-70`
                  )}
                >
                  <Icon className="w-4 h-4" />
                  <span className="font-medium">{label}</span>
                  <span className="ml-1 bg-white/20 px-2 py-1 rounded text-xs">
                    {permissionCounts[type]}
                  </span>
                </Button>
              ))}
            </div>
          </div>
          
          {/* Permission Summary */}
          <div className="text-sm text-gray-600">
            Assigned: {Object.keys(permissions).length} / {folders.length} folders
          </div>
        </div>
      </div>
    </div>
  );
}