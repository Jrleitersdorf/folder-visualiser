import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Trash2, Edit, Users, Eye, EyeOff, Lock } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';
import type { Role, Folder, RolePermission } from '@shared/schema';

interface RolePanelProps {
  isOpen: boolean;
  onClose: () => void;
  folders: Folder[];
  projectId: string;
  selectedRoleId: number | null;
  onRoleSelect: (roleId: number | null) => void;
  onEnterEditMode?: () => void;
  onEditRole?: (role: Role) => void;
}

interface PermissionCounts {
  read_write: number;
  read_only: number;
  no_access: number;
}

export function RolePanel({
  isOpen,
  onClose,
  folders,
  projectId,
  selectedRoleId,
  onRoleSelect,
  onEditRole
}: RolePanelProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState<number | null>(null);
  const [editingPermissions, setEditingPermissions] = useState<number | null>(null);
  const [permissionMode, setPermissionMode] = useState<'read_write' | 'read_only' | 'no_access'>('read_write');
  const [selectedFolders, setSelectedFolders] = useState<Set<number>>(new Set());
  const [newRole, setNewRole] = useState({ name: '', description: '' });

  const queryClient = useQueryClient();

  const { data: roles = [] } = useQuery<Role[]>({
    queryKey: ['/api/roles'],
    enabled: isOpen
  });

  const { data: permissions = [] } = useQuery<RolePermission[]>({
    queryKey: ['/api/permissions', projectId],
    enabled: isOpen
  });

  const createRoleMutation = useMutation({
    mutationFn: async (data: { name: string; description: string; isAdmin: boolean }) => {
      const response = await fetch('/api/roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/roles'] });
      setIsCreating(false);
      setNewRole({ name: '', description: '' });
    }
  });

  const updateRoleMutation = useMutation({
    mutationFn: async ({ id, ...data }: { id: number; name: string; description: string }) => {
      const response = await fetch(`/api/roles/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/roles'] });
      setIsEditing(null);
    }
  });

  const deleteRoleMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await fetch(`/api/roles/${id}`, {
        method: 'DELETE'
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/roles'] });
      if (selectedRoleId) {
        onRoleSelect(null);
      }
    }
  });

  const setPermissionsMutation = useMutation({
    mutationFn: async ({ roleId, permissions }: { roleId: number; permissions: any[] }) => {
      const response = await fetch(`/api/roles/${roleId}/permissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ permissions })
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/permissions', projectId] });
      setEditingPermissions(null);
      setSelectedFolders(new Set());
    }
  });

  const handleCreateRole = () => {
    if (newRole.name.trim()) {
      createRoleMutation.mutate({
        ...newRole,
        isAdmin: false
      });
    }
  };

  const handleUpdateRole = (role: Role) => {
    updateRoleMutation.mutate({
      id: role.id,
      name: role.name,
      description: role.description || ''
    });
  };

  const handleDeleteRole = (id: number) => {
    deleteRoleMutation.mutate(id);
  };

  const handleStartPermissionEditing = (roleId: number) => {
    const rolePermissions = permissions.filter((p: RolePermission) => p.roleId === roleId);
    const folderIds = new Set(
      rolePermissions
        .filter((p: RolePermission) => p.permission === permissionMode)
        .map((p: RolePermission) => p.folderId)
    );
    setSelectedFolders(folderIds);
    setEditingPermissions(roleId);
  };

  const handleFolderToggle = (folderId: number) => {
    const newSelected = new Set(selectedFolders);
    if (newSelected.has(folderId)) {
      newSelected.delete(folderId);
    } else {
      newSelected.add(folderId);
    }
    setSelectedFolders(newSelected);
  };

  const handleSavePermissions = () => {
    if (editingPermissions === null) return;

    const newPermissions = Array.from(selectedFolders).map(folderId => ({
      folderId,
      permission: permissionMode,
      projectId
    }));

    setPermissionsMutation.mutate({
      roleId: editingPermissions,
      permissions: newPermissions
    });
  };

  const getRolePermissionCount = (roleId: number) => {
    const rolePermissions = permissions.filter((p: RolePermission) => p.roleId === roleId);
    const readWrite = rolePermissions.filter((p: RolePermission) => p.permission === 'read_write').length;
    const readOnly = rolePermissions.filter((p: RolePermission) => p.permission === 'read_only').length;
    const noAccess = rolePermissions.filter((p: RolePermission) => p.permission === 'no_access').length;
    return { readWrite, readOnly, noAccess };
  };

  if (!isOpen) return null;

  return (
    <div className="fixed left-0 top-0 h-full w-80 border-r shadow-lg z-40 overflow-y-auto" style={{ backgroundColor: 'var(--panel-background)' }} data-testid="role-panel">
      <div className="p-4 border-b">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Users className="h-5 w-5" />
            Role Management
          </h2>
          <Button variant="ghost" size="sm" onClick={onClose}>
            ×
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <Button 
          onClick={() => setIsCreating(true)}
          className="w-full"
        >
          Add New Role
        </Button>

        <div className="space-y-3">
          {roles.map((role: Role) => {
            const permCounts = getRolePermissionCount(role.id);
            const isSelected = selectedRoleId === role.id;
            
            return (
              <Card 
                key={role.id} 
                className={`cursor-pointer ${
                  isSelected ? 'ring-2 ring-blue-500 bg-blue-50' : ''
                }`}
                onClick={() => onRoleSelect(isSelected ? null : role.id)}
              >
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm flex items-center gap-2">
                      {role.isAdmin && <Lock className="h-4 w-4 text-amber-500" />}
                      {role.name}
                    </CardTitle>
                    {!role.isAdmin && (
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsEditing(role.id);
                          }}
                        >
                          <Edit className="h-3 w-3" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteRole(role.id);
                          }}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  {role.description && (
                    <p className="text-xs text-gray-600 mb-2">{role.description}</p>
                  )}
                  <div className="flex gap-1 flex-wrap">
                    <Badge variant="secondary" className="text-xs bg-green-100 text-green-800">
                      {permCounts.readWrite} R/W
                    </Badge>
                    <Badge variant="secondary" className="text-xs bg-yellow-100 text-yellow-800">
                      {permCounts.readOnly} R
                    </Badge>
                    <Badge variant="secondary" className="text-xs bg-red-100 text-red-800">
                      {permCounts.noAccess} None
                    </Badge>
                  </div>
                  {!role.isAdmin && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full mt-2"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onEditRole) {
                          onEditRole(role);
                          onClose();
                        }
                      }}
                    >
                      Edit Permissions
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Create Role Dialog */}
      <Dialog open={isCreating} onOpenChange={setIsCreating}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Role</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              placeholder="Role name"
              value={newRole.name}
              onChange={(e) => setNewRole({ ...newRole, name: e.target.value })}
            />
            <Textarea
              placeholder="Description (optional)"
              value={newRole.description}
              onChange={(e) => setNewRole({ ...newRole, description: e.target.value })}
            />
            <div className="flex gap-2">
              <Button onClick={handleCreateRole} disabled={!newRole.name.trim()}>
                Create Role
              </Button>
              <Button variant="outline" onClick={() => setIsCreating(false)}>
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Permissions Dialog */}
      <Dialog open={editingPermissions !== null} onOpenChange={() => setEditingPermissions(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Role Permissions</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex gap-2">
              <Button
                variant={permissionMode === 'read_write' ? 'default' : 'outline'}
                onClick={() => setPermissionMode('read_write')}
                className="bg-green-600 hover:bg-green-700"
              >
                Read/Write
              </Button>
              <Button
                variant={permissionMode === 'read_only' ? 'default' : 'outline'}
                onClick={() => setPermissionMode('read_only')}
                className="bg-yellow-600 hover:bg-yellow-700"
              >
                Read Only
              </Button>
              <Button
                variant={permissionMode === 'no_access' ? 'default' : 'outline'}
                onClick={() => setPermissionMode('no_access')}
                className="bg-red-600 hover:bg-red-700"
              >
                No Access
              </Button>
            </div>
            
            <div className="max-h-60 overflow-y-auto border rounded p-2">
              <div className="grid grid-cols-2 gap-2">
                {folders.map((folder) => (
                  <div
                    key={folder.id}
                    className={`p-2 border rounded cursor-pointer ${
                      selectedFolders.has(folder.id) ? 'bg-blue-100 border-blue-500' : 'hover:bg-gray-50'
                    }`}
                    onClick={() => handleFolderToggle(folder.id)}
                  >
                    <div className="flex items-center gap-2">
                      {selectedFolders.has(folder.id) ? (
                        <Eye className="h-4 w-4 text-blue-600" />
                      ) : (
                        <EyeOff className="h-4 w-4 text-gray-400" />
                      )}
                      <span className="text-sm truncate">{folder.name}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            
            <div className="flex gap-2">
              <Button onClick={handleSavePermissions}>
                Save Permissions
              </Button>
              <Button variant="outline" onClick={() => setEditingPermissions(null)}>
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}