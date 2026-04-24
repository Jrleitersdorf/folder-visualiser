import { memo } from 'react';
import { Folder } from '@shared/schema';
import { ColorScheme, COLOR_SCHEMES } from './color-scheme-selector';

interface SimpleFolderRendererProps {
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

const SimpleFolderItem = memo(({ 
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
  // Simple fixed sizing - no automatic calculations
  const dotSize = 8; // Fixed dot size
  const labelOffset = 15; // Distance from dot to label
  const fontSize = 12; // Fixed font size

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
  const isParent = folder.parentId === null; // Root folders are parent nodes

  return (
    <g
      key={folder.id}
      data-folder-id={folder.id}
      data-permission-type={roleEditMode?.isActive ? roleEditMode.getFolderAccessType(folder.id) : undefined}
      data-testid="folder-item"
      className="cursor-pointer"
      style={{ 
        transform: `translate(${folder.x}px, ${folder.y}px)`,
      }}
      onMouseDown={handleClick}
      onContextMenu={(e) => onContextMenu(e, folder.id)}
    >
      {/* Dot (circle) with depth-based color coding */}
      <circle
        cx={0}
        cy={0}
        r={dotSize / 2}
        fill={dotColor}
        stroke={isSelected ? '#2563eb' : isDropTarget ? '#10b981' : 'currentColor'}
        strokeWidth={isSelected || isDropTarget ? 3 : 1}
        className={`
          transition-all duration-200 ease-out
          ${isSelected ? 'filter drop-shadow-lg' : ''}
          ${isDropTarget ? 'filter drop-shadow-xl' : ''}
          hover:stroke-blue-400 hover:stroke-2
          text-white dark:text-gray-800
        `}
      />
      
      {/* Label with proper dark/light mode theming */}
      <text
        x={labelOffset}
        y={0}
        dy="0.35em"
        fontSize={fontSize}
        fill="currentColor"
        className={`
          select-none pointer-events-none font-medium
          ${isSelected ? 'text-blue-600 dark:text-blue-400 font-semibold' : 'text-gray-700 dark:text-gray-300'}
          ${roleEditMode?.isActive ? 'text-gray-800 dark:text-gray-200' : ''}
        `}
        style={{
          paintOrder: 'stroke',
          stroke: 'white',
          strokeWidth: 3,
          strokeLinejoin: 'round'
        }}
      >
        {folder.name}
      </text>
    </g>
  );
});

SimpleFolderItem.displayName = 'SimpleFolderItem';

interface Connection {
  id: number;
  fromFolderId: number;
  toFolderId: number;
}

interface ExtendedSimpleFolderRendererProps extends SimpleFolderRendererProps {
  connections?: Connection[];
}

export const SimpleFolderRenderer = memo(({
  folders,
  connections = [],
  selectedFolder,
  dropTarget,
  canvasTransform,
  onMouseDown,
  onContextMenu,
  getFolderColor,
  getFolderDepth,
  roleEditMode,
  colorScheme
}: ExtendedSimpleFolderRendererProps) => {
  // Render connections between folders
  const renderConnections = () => {
    return connections.map((connection) => {
      const fromFolder = folders.find(f => f.id === connection.fromFolderId);
      const toFolder = folders.find(f => f.id === connection.toFolderId);
      
      if (!fromFolder || !toFolder) return null;

      return (
        <line
          key={connection.id}
          x1={fromFolder.x}
          y1={fromFolder.y}
          x2={toFolder.x}
          y2={toFolder.y}
          stroke="currentColor"
          strokeWidth="1"
          strokeOpacity="0.4"
          className="connection-line text-gray-400 dark:text-gray-600"
        />
      );
    });
  };

  return (
    <svg
      width="100%"
      height="100%"
      style={{ 
        position: 'absolute',
        top: 0,
        left: 0,
        pointerEvents: 'none'
      }}
    >
      <g
        style={{
          transform: `translate(${canvasTransform.x}px, ${canvasTransform.y}px) scale(${canvasTransform.scale})`,
          pointerEvents: 'auto'
        }}
      >
        {/* Render connections first (behind folders) */}
        {renderConnections()}
        
        {/* Render folders */}
        {folders.map((folder) => (
          <SimpleFolderItem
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
      </g>
    </svg>
  );
});

SimpleFolderRenderer.displayName = 'SimpleFolderRenderer';