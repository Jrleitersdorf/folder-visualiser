import { memo } from 'react';
import { Folder } from '@shared/schema';
import { ColorScheme, COLOR_SCHEMES } from './color-scheme-selector';

interface DotFolderRendererProps {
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

const DotFolderItem = memo(({ 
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
  // Get folder color based on role editing mode and color scheme
  const getFolderColor = () => {
    const currentScheme = colorScheme || COLOR_SCHEMES[0];
    
    if (roleEditMode?.isActive) {
      const accessType = roleEditMode.getFolderAccessType(folder.id);
      switch (accessType) {
        case 'read_write':
          return currentScheme.roleDotColors.read_write;
        case 'read_only':
          return currentScheme.roleDotColors.read_only;
        case 'no_access':
          return currentScheme.roleDotColors.no_access;
        default:
          return currentScheme.roleDotColors.unassigned;
      }
    }
    
    // Use color scheme dotColors by depth when not in role editing mode
    return currentScheme.dotColors[depth % currentScheme.dotColors.length];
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

  const dotColor = getFolderColor();
  const dotSize = 12; // Slightly larger dots

  // Calculate text rotation based on position relative to center
  const angle = Math.atan2(folder.y, folder.x);
  const degrees = (angle * 180) / Math.PI;
  const shouldRotateText = Math.abs(degrees) > 90 && Math.abs(degrees) < 270;
  const textRotation = shouldRotateText ? degrees + 180 : degrees;

  return (
    <div
      key={folder.id}
      data-folder-id={folder.id}
      data-permission-type={roleEditMode?.isActive ? roleEditMode.getFolderAccessType(folder.id) : undefined}
      data-testid="folder-item"
      className="absolute cursor-pointer select-none"
      style={{
        left: `${folder.x}px`,
        top: `${folder.y}px`,
        transform: `translate(-50%, -50%)`,
      }}
      onMouseDown={handleClick}
      onContextMenu={(e) => onContextMenu(e, folder.id)}
    >
      {/* Dot */}
      <div
        className={`
          rounded-full transition-all duration-200 ease-out flex items-center justify-center
          ${isSelected ? 'ring-2 ring-blue-500 ring-offset-2' : ''}
          ${isDropTarget ? 'ring-2 ring-green-500 ring-offset-2' : ''}
          hover:scale-110
        `}
        style={{
          width: `${dotSize}px`,
          height: `${dotSize}px`,
          backgroundColor: dotColor,
          boxShadow: isSelected || isDropTarget ? '0 4px 12px rgba(0,0,0,0.15)' : '0 2px 4px rgba(0,0,0,0.1)',
        }}
      />
      
      {/* Label */}
      <div
        className={`
          absolute left-full ml-2 top-1/2 -translate-y-1/2
          text-xs font-medium whitespace-nowrap pointer-events-none
          ${isSelected ? 'text-blue-600 dark:text-blue-400 font-semibold' : 'text-gray-700 dark:text-gray-300'}
          ${roleEditMode?.isActive ? 'text-gray-800 dark:text-gray-200' : ''}
        `}
        style={{
          textShadow: '0 1px 2px rgba(255,255,255,0.8)',
          transform: `rotate(${textRotation}deg)`,
          transformOrigin: 'left center'
        }}
      >
        {folder.name}
      </div>
    </div>
  );
});

DotFolderItem.displayName = 'DotFolderItem';

export const DotFolderRenderer = memo(({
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
}: DotFolderRendererProps) => {
  return (
    <div
      className="absolute inset-0 pointer-events-none"
      style={{
        transform: `translate(${canvasTransform.x}px, ${canvasTransform.y}px) scale(${canvasTransform.scale})`,
        transformOrigin: '0 0',
      }}
    >
      <div className="relative pointer-events-auto">
        {folders.map((folder) => (
          <DotFolderItem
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
    </div>
  );
});

DotFolderRenderer.displayName = 'DotFolderRenderer';