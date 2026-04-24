import { memo } from 'react';
import { Folder } from '@shared/schema';
import { ColorScheme, COLOR_SCHEMES } from './color-scheme-selector';

interface RoleAwareFolderRendererProps {
  folders: Folder[];
  selectedFolder: number | null;
  dropTarget: number | null;
  canvasTransform: { scale: number; x: number; y: number };
  onMouseDown: (e: React.MouseEvent, folderId: number) => void;
  onContextMenu: (e: React.MouseEvent, folderId: number) => void;
  getFolderColor: (folderId: number) => string;
  getFolderDepth: (folderId: number) => number;
  colorScheme?: ColorScheme;
  roleEditMode?: {
    isActive: boolean;
    onFolderClick: (folderId: number) => void;
    getFolderAccessType: (folderId: number) => 'read_write' | 'read_only' | 'no_access' | null;
  };
}

const FolderItem = memo(({ 
  folder,
  isSelected,
  isDropTarget,
  depth,
  onMouseDown,
  onContextMenu,
  roleEditMode,
  colorScheme
}: {
  folder: Folder;
  isSelected: boolean;
  isDropTarget: boolean;
  depth: number;
  onMouseDown: (e: React.MouseEvent, folderId: number) => void;
  onContextMenu: (e: React.MouseEvent, folderId: number) => void;
  colorScheme?: ColorScheme;
  roleEditMode?: {
    isActive: boolean;
    onFolderClick: (folderId: number) => void;
    getFolderAccessType: (folderId: number) => 'read_write' | 'read_only' | 'no_access' | null;
  };
}) => {
  // Progressive sizing matching backend algorithm: largest at root, smaller as distance increases
  let finalSize;
  if (depth === 0) {
    finalSize = 200; // Root folder - largest
  } else if (depth === 1) {
    finalSize = 170; // First level - 15% smaller
  } else if (depth === 2) {
    finalSize = 145; // Second level - continued reduction
  } else if (depth === 3) {
    finalSize = 123; // Third level
  } else if (depth === 4) {
    finalSize = 105; // Fourth level
  } else {
    // Progressive scaling for deeper levels, minimum 80px
    finalSize = Math.max(80, 200 * Math.pow(0.85, depth));
  }
  
  const nameLength = folder.name.length;
  const textBasedWidth = Math.max(
    finalSize * 1.8, 
    nameLength * (finalSize * 0.12 * 0.65) + (20 * (depth === 0 ? 1.0 : Math.pow(0.88, depth)))
  );
  
  const width = Math.min(textBasedWidth, finalSize * 2.5);
  const height = finalSize * 0.65;
  const fontSize = finalSize * 0.12;

  // Get folder color based on role editing mode and color scheme
  const getFolderColor = () => {
    const currentScheme = colorScheme || COLOR_SCHEMES[0]; // Default to soft pastels
    
    if (roleEditMode?.isActive) {
      const accessType = roleEditMode.getFolderAccessType(folder.id);
      switch (accessType) {
        case 'read_write':
          return currentScheme.roleColors.read_write;
        case 'read_only':
          return currentScheme.roleColors.read_only;
        case 'no_access':
          return currentScheme.roleColors.no_access;
        default:
          return currentScheme.roleColors.unassigned;
      }
    }
    
    // Use color scheme gradients by depth when not in role editing mode
    return currentScheme.gradients[depth % currentScheme.gradients.length];
  };

  const handleClick = (e: React.MouseEvent) => {
    if (roleEditMode?.isActive) {
      e.preventDefault();
      e.stopPropagation();
      roleEditMode.onFolderClick(folder.id);
      window.dispatchEvent(new CustomEvent('roleFolderClick', {
        detail: { folderId: folder.id }
      }));
    } else {
      onMouseDown(e, folder.id);
    }
  };

  return (
    <div
      key={folder.id}
      data-folder-id={folder.id}
      data-permission-type={roleEditMode?.isActive ? roleEditMode.getFolderAccessType(folder.id) : undefined}
      data-testid="folder-item"
      draggable={true}
      className={`
        absolute cursor-pointer transition-all duration-300 ease-out
        flex items-center justify-center text-center px-4 py-3 select-none
        backdrop-blur-sm border border-white/20
        ${isSelected ? 'ring-4 ring-blue-400/50 scale-105 shadow-xl' : 'shadow-lg'}
        ${isDropTarget ? 'ring-4 ring-green-400/50 scale-110 shadow-2xl' : ''}
        hover:scale-105 hover:shadow-xl hover:border-white/40
        ${roleEditMode?.isActive ? 'border-white/60 shadow-2xl' : 'border-white/20'}
      `}
      style={{
        left: folder.x - width / 2,
        top: folder.y - height / 2,
        width: width,
        height: height,
        fontSize: `${fontSize}px`,
        zIndex: isSelected ? 1000 : 1 + depth,
        background: getFolderColor(),
        color: roleEditMode?.isActive ? '#1f2937' : '#374151',
        fontWeight: roleEditMode?.isActive ? '600' : '500',
        borderRadius: '16px',
        backdropFilter: 'blur(8px)',
        fontFamily: 'system-ui, -apple-system, sans-serif'
      }}
      onMouseDown={handleClick}
      onContextMenu={(e) => onContextMenu(e, folder.id)}
    >
      <span className="leading-tight break-words max-w-full text-shadow-sm">
        {folder.name}
      </span>
    </div>
  );
});

FolderItem.displayName = 'FolderItem';

export const RoleAwareFolderRenderer = memo(({
  folders,
  selectedFolder,
  dropTarget,
  canvasTransform,
  onMouseDown,
  onContextMenu,
  getFolderColor,
  getFolderDepth,
  roleEditMode,
  colorScheme
}: RoleAwareFolderRendererProps) => {
  return (
    <div data-testid="role-aware-folder-renderer">
      {folders.map((folder) => (
        <FolderItem
          key={folder.id}
          folder={folder}
          isSelected={selectedFolder === folder.id}
          isDropTarget={dropTarget === folder.id}
          depth={getFolderDepth(folder.id)}
          onMouseDown={onMouseDown}
          onContextMenu={onContextMenu}
          roleEditMode={roleEditMode}
          colorScheme={colorScheme}
        />
      ))}
    </div>
  );
});

RoleAwareFolderRenderer.displayName = 'RoleAwareFolderRenderer';