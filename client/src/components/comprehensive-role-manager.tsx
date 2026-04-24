import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Plus, Edit2, Trash2, Users, Shield, Eye, EyeOff, Lock, CheckCircle2, XCircle, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Role, RolePermission, Folder } from "@shared/schema";

interface ComprehensiveRoleManagerProps {
  isOpen: boolean;
  onClose: () => void;
  folders: Folder[];
  projectId: string;
}

type AccessType = 'read_write' | 'read_only' | 'no_access';

interface FolderPermissions {
  [folderId: number]: AccessType;
}

export function ComprehensiveRoleManager({
  isOpen,
  onClose,
  folders,
  projectId
}: ComprehensiveRoleManagerProps) {
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [folderPermissions, setFolderPermissions] = useState<FolderPermissions>({});
  const [newRole, setNewRole] = useState({ name: '', description: '' });
  const [searchTerm, setSearchTerm] = useState('');
  const [permissionFilter, setPermissionFilter] = useState<'all' | AccessType>('all');
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Load all roles
  const { data: roles = [], isLoading: rolesLoading } = useQuery<Role[]>({
    queryKey: ['/api/roles'],
    enabled: isOpen
  });

  // Load permissions for selected role
  const { data: permissions = [] } = useQuery<RolePermission[]>({
    queryKey: ['/api/permissions', selectedRole?.id],
    enabled: !!selectedRole,
    queryFn: async () => {
      if (!selectedRole) return [];
      const response = await fetch(`/api/permissions/${selectedRole.id}`);
      return response.json();
    }
  });

  // Update folder permissions when permissions data changes
  useEffect(() => {
    if (permissions && permissions.length > 0 && selectedRole) {
      const permissionMap: FolderPermissions = {};
      permissions.forEach(p => {
        permissionMap[p.folderId] = p.permission as AccessType;
      });
      setFolderPermissions(prev => {
        const isEqual = JSON.stringify(prev) === JSON.stringify(permissionMap);
        return isEqual ? prev : permissionMap;
      });
    } else {
      setFolderPermissions(prev => Object.keys(prev).length === 0 ? prev : {});
    }
  }, [permissions, selectedRole?.id]);

  // Create role mutation
  const createRoleMutation = useMutation({
    mutationFn: async (roleData: { name: string; description: string }) => {
      const response = await fetch('/api/roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(roleData)
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/roles'] });
      setIsCreating(false);
      setNewRole({ name: '', description: '' });
      toast({
        title: "Role created successfully",
        description: "New role has been added to the system"
      });
    },
    onError: () => {
      toast({
        title: "Failed to create role",
        variant: "destructive"
      });
    }
  });

  // Update role mutation
  const updateRoleMutation = useMutation({
    mutationFn: async (data: { id: number; updates: Partial<Role> }) => {
      const response = await fetch(`/api/roles/${data.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data.updates)
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/roles'] });
      setIsEditing(false);
      toast({
        title: "Role updated successfully"
      });
    }
  });

  // Delete role mutation
  const deleteRoleMutation = useMutation({
    mutationFn: async (roleId: number) => {
      const response = await fetch(`/api/roles/${roleId}`, { method: 'DELETE' });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/roles'] });
      setSelectedRole(null);
      toast({
        title: "Role deleted successfully"
      });
    }
  });

  // Save permissions mutation
  const savePermissionsMutation = useMutation({
    mutationFn: async (data: { roleId: number; permissions: any[] }) => {
      const response = await fetch(`/api/permissions/${data.roleId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ permissions: data.permissions })
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/permissions', selectedRole?.id] });
      toast({
        title: "Permissions saved successfully"
      });
    }
  });

  const handlePermissionChange = (folderId: number, permission: AccessType) => {
    setFolderPermissions(prev => ({
      ...prev,
      [folderId]: permission
    }));
  };

  const savePermissions = () => {
    if (!selectedRole) return;

    const permissionArray = Object.entries(folderPermissions).map(([folderId, permission]) => ({
      folderId: parseInt(folderId),
      permission,
      projectId
    }));

    savePermissionsMutation.mutate({
      roleId: selectedRole.id,
      permissions: permissionArray
    });
  };

  const getPermissionCounts = (roleId: number) => {
    const rolePermissions = permissions.filter(p => p.roleId === roleId);
    return {
      read_write: rolePermissions.filter(p => p.permission === 'read_write').length,
      read_only: rolePermissions.filter(p => p.permission === 'read_only').length,
      no_access: rolePermissions.filter(p => p.permission === 'no_access').length,
      total: folders.length
    };
  };

  const getAccessIcon = (access: AccessType) => {
    switch (access) {
      case 'read_write': return <CheckCircle2 className="h-4 w-4 text-green-600" />;
      case 'read_only': return <Eye className="h-4 w-4 text-yellow-600" />;
      case 'no_access': return <XCircle className="h-4 w-4 text-red-600" />;
    }
  };

  const getAccessColor = (access: AccessType) => {
    switch (access) {
      case 'read_write': return 'bg-green-100 text-green-800 border-green-200';
      case 'read_only': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'no_access': return 'bg-red-100 text-red-800 border-red-200';
    }
  };

  const filteredFolders = folders.filter(folder => {
    const matchesSearch = folder.name.toLowerCase().includes(searchTerm.toLowerCase());
    if (permissionFilter === 'all') {
      return matchesSearch;
    }
    const folderPermission = folderPermissions[folder.id];
    const matchesPermission = folderPermission === permissionFilter || !folderPermission;
    return matchesSearch && matchesPermission;
  });

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Comprehensive Role Manager
          </DialogTitle>
        </DialogHeader>

        <div className="flex gap-6 h-[75vh]">
          {/* Left Panel - Role List */}
          <div className="w-80 border-r pr-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Roles</h3>
              <Button 
                size="sm" 
                onClick={() => setIsCreating(true)}
                className="flex items-center gap-2"
              >
                <Plus className="h-4 w-4" />
                New Role
              </Button>
            </div>

            <ScrollArea className="h-[calc(100%-60px)]">
              <div className="space-y-2">
                {rolesLoading ? (
                  <div className="text-center py-8 text-muted-foreground">
                    Loading roles...
                  </div>
                ) : roles.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No roles created yet
                  </div>
                ) : (
                  roles.map((role) => {
                    const counts = getPermissionCounts(role.id);
                    return (
                      <Card 
                        key={role.id}
                        className={`cursor-pointer transition-all ${
                          selectedRole?.id === role.id ? 'ring-2 ring-blue-500 bg-blue-50' : 'hover:bg-gray-50'
                        }`}
                        onClick={() => setSelectedRole(role)}
                      >
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <h4 className="font-medium">{role.name}</h4>
                              {role.description && (
                                <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                                  {role.description}
                                </p>
                              )}
                            </div>
                            <div className="flex gap-1 ml-2">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedRole(role);
                                  setIsEditing(true);
                                }}
                              >
                                <Edit2 className="h-3 w-3" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteRoleMutation.mutate(role.id);
                                }}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                          
                          <div className="flex gap-2 mt-3">
                            <Badge variant="outline" className="text-xs">
                              <CheckCircle2 className="h-3 w-3 mr-1 text-green-600" />
                              {counts.read_write}
                            </Badge>
                            <Badge variant="outline" className="text-xs">
                              <Eye className="h-3 w-3 mr-1 text-yellow-600" />
                              {counts.read_only}
                            </Badge>
                            <Badge variant="outline" className="text-xs">
                              <XCircle className="h-3 w-3 mr-1 text-red-600" />
                              {counts.no_access}
                            </Badge>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })
                )}
              </div>
            </ScrollArea>
          </div>

          {/* Right Panel - Role Details & Permissions */}
          <div className="flex-1">
            {isCreating ? (
              <Card>
                <CardHeader>
                  <CardTitle>Create New Role</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="role-name">Role Name</Label>
                    <Input
                      id="role-name"
                      value={newRole.name}
                      onChange={(e) => setNewRole(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="Enter role name"
                    />
                  </div>
                  <div>
                    <Label htmlFor="role-description">Description</Label>
                    <Textarea
                      id="role-description"
                      value={newRole.description}
                      onChange={(e) => setNewRole(prev => ({ ...prev, description: e.target.value }))}
                      placeholder="Enter role description"
                      rows={3}
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button 
                      onClick={() => createRoleMutation.mutate(newRole)}
                      disabled={!newRole.name.trim() || createRoleMutation.isPending}
                    >
                      Create Role
                    </Button>
                    <Button variant="outline" onClick={() => setIsCreating(false)}>
                      Cancel
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : selectedRole ? (
              <div className="space-y-6">
                {/* Role Info */}
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle>{selectedRole.name}</CardTitle>
                        {selectedRole.description && (
                          <CardDescription className="mt-1">
                            {selectedRole.description}
                          </CardDescription>
                        )}
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setIsEditing(true)}
                      >
                        <Edit2 className="h-4 w-4 mr-2" />
                        Edit Role
                      </Button>
                    </div>
                  </CardHeader>
                </Card>

                {/* Permissions */}
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle>Folder Permissions</CardTitle>
                      <Button onClick={savePermissions} size="sm">
                        Save Permissions
                      </Button>
                    </div>
                    <CardDescription>
                      Assign access levels to folders for this role
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {/* Filters */}
                    <div className="flex gap-4 mb-4">
                      <div className="flex-1">
                        <Input
                          placeholder="Search folders..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                        />
                      </div>
                      <Select
                        value={permissionFilter}
                        onValueChange={(value: 'all' | AccessType) => setPermissionFilter(value)}
                      >
                        <SelectTrigger className="w-48">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Permissions</SelectItem>
                          <SelectItem value="read_write">Read/Write</SelectItem>
                          <SelectItem value="read_only">Read Only</SelectItem>
                          <SelectItem value="no_access">No Access</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Permission Summary */}
                    <div className="grid grid-cols-4 gap-4 mb-6">
                      <div className="text-center p-3 bg-green-50 rounded">
                        <div className="text-2xl font-bold text-green-600">
                          {Object.values(folderPermissions).filter(p => p === 'read_write').length}
                        </div>
                        <div className="text-sm text-green-700">Read/Write</div>
                      </div>
                      <div className="text-center p-3 bg-yellow-50 rounded">
                        <div className="text-2xl font-bold text-yellow-600">
                          {Object.values(folderPermissions).filter(p => p === 'read_only').length}
                        </div>
                        <div className="text-sm text-yellow-700">Read Only</div>
                      </div>
                      <div className="text-center p-3 bg-red-50 rounded">
                        <div className="text-2xl font-bold text-red-600">
                          {Object.values(folderPermissions).filter(p => p === 'no_access').length}
                        </div>
                        <div className="text-sm text-red-700">No Access</div>
                      </div>
                      <div className="text-center p-3 bg-gray-50 rounded">
                        <div className="text-2xl font-bold text-gray-600">
                          {folders.length - Object.keys(folderPermissions).length}
                        </div>
                        <div className="text-sm text-gray-700">Unassigned</div>
                      </div>
                    </div>

                    {/* Folder List */}
                    <ScrollArea className="h-96">
                      <div className="space-y-2">
                        {filteredFolders.map((folder) => (
                          <div
                            key={folder.id}
                            className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50"
                          >
                            <div className="flex items-center gap-3">
                              <div className="text-sm font-medium">{folder.name}</div>
                              {folderPermissions[folder.id] && (
                                <Badge 
                                  variant="outline" 
                                  className={`text-xs ${getAccessColor(folderPermissions[folder.id])}`}
                                >
                                  {getAccessIcon(folderPermissions[folder.id])}
                                  <span className="ml-1">
                                    {folderPermissions[folder.id].replace('_', ' ').toUpperCase()}
                                  </span>
                                </Badge>
                              )}
                            </div>
                            <Select
                              value={folderPermissions[folder.id] || 'unassigned'}
                              onValueChange={(value: AccessType) => handlePermissionChange(folder.id, value)}
                            >
                              <SelectTrigger className="w-32">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="read_write">Read/Write</SelectItem>
                                <SelectItem value="read_only">Read Only</SelectItem>
                                <SelectItem value="no_access">No Access</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  </CardContent>
                </Card>
              </div>
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                <div className="text-center">
                  <Shield className="h-12 w-12 mx-auto mb-4" />
                  <p>Select a role to manage permissions</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Edit Role Dialog */}
        {isEditing && selectedRole && (
          <Dialog open={isEditing} onOpenChange={setIsEditing}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Edit Role</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="edit-name">Role Name</Label>
                  <Input
                    id="edit-name"
                    defaultValue={selectedRole.name}
                    onChange={(e) => {
                      setSelectedRole(prev => prev ? { ...prev, name: e.target.value } : null);
                    }}
                  />
                </div>
                <div>
                  <Label htmlFor="edit-description">Description</Label>
                  <Textarea
                    id="edit-description"
                    defaultValue={selectedRole.description || ''}
                    onChange={(e) => {
                      setSelectedRole(prev => prev ? { ...prev, description: e.target.value } : null);
                    }}
                    rows={3}
                  />
                </div>
                <div className="flex gap-2">
                  <Button 
                    onClick={() => {
                      updateRoleMutation.mutate({
                        id: selectedRole.id,
                        updates: {
                          name: selectedRole.name,
                          description: selectedRole.description
                        }
                      });
                    }}
                  >
                    Save Changes
                  </Button>
                  <Button variant="outline" onClick={() => setIsEditing(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </DialogContent>
    </Dialog>
  );
}