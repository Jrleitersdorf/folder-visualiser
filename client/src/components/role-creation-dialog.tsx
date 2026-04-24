import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Save, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { queryClient } from '@/lib/queryClient';

interface RoleCreationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onRoleCreated: (role: any) => void;
}

export function RoleCreationDialog({
  isOpen,
  onClose,
  onRoleCreated
}: RoleCreationDialogProps) {
  const [roleName, setRoleName] = useState('');
  const [roleDescription, setRoleDescription] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const { toast } = useToast();

  const handleCreate = async () => {
    if (!roleName.trim()) {
      toast({
        title: "Role name required",
        description: "Please enter a name for this role",
        variant: "destructive"
      });
      return;
    }

    setIsCreating(true);
    try {
      const response = await fetch('/api/roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: roleName.trim(),
          description: roleDescription.trim()
        })
      });

      if (!response.ok) {
        throw new Error('Failed to create role');
      }

      const newRole = await response.json();
      
      toast({
        title: "Role created successfully",
        description: `Role "${roleName}" has been created. You can now assign folder permissions.`
      });

      // Invalidate roles cache
      queryClient.invalidateQueries({ queryKey: ['/api/roles'] });
      
      // Pass the new role to parent and close dialog
      onRoleCreated(newRole);
      
      // Reset form
      setRoleName('');
      setRoleDescription('');
      onClose();
    } catch (error) {
      toast({
        title: "Failed to create role",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive"
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleClose = () => {
    setRoleName('');
    setRoleDescription('');
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create New Role</DialogTitle>
          <DialogDescription>
            Enter a name and description for the new role. After creating the role, you'll be able to assign folder permissions.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4 pt-4">
          <div>
            <label className="text-sm font-medium mb-2 block">Role Name *</label>
            <Input
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              placeholder="e.g., Marketing Team, Sales Representatives..."
              className="w-full"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && roleName.trim()) {
                  handleCreate();
                }
              }}
            />
          </div>
          
          <div>
            <label className="text-sm font-medium mb-2 block">Description</label>
            <Textarea
              value={roleDescription}
              onChange={(e) => setRoleDescription(e.target.value)}
              placeholder="Describe the role's purpose and responsibilities..."
              className="w-full resize-none"
              rows={3}
            />
          </div>
        </div>

        <div className="flex items-center justify-end space-x-2 pt-6">
          <Button
            onClick={handleClose}
            variant="outline"
            disabled={isCreating}
          >
            <X className="w-4 h-4 mr-2" />
            Cancel
          </Button>
          <Button
            onClick={handleCreate}
            disabled={isCreating || !roleName.trim()}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Save className="w-4 h-4 mr-2" />
            {isCreating ? 'Creating...' : 'Create Role'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}