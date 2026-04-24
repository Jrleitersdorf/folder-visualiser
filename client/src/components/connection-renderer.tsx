import { memo } from 'react';
import { Connection, Folder } from '@shared/schema';

interface ConnectionRendererProps {
  connections: Connection[];
  folders: Folder[];
  canvasTransform: { scale: number; x: number; y: number };
}

export const ConnectionRenderer = memo(({
  connections,
  folders,
  canvasTransform
}: ConnectionRendererProps) => {
  if (connections.length === 0 || folders.length === 0) return null;

  return (
    <div 
      className="absolute inset-0 pointer-events-none"
      style={{
        transform: `translate(${canvasTransform.x}px, ${canvasTransform.y}px) scale(${canvasTransform.scale})`,
        transformOrigin: '0 0',
      }}
    >
      {connections.map(connection => {
        const fromFolder = folders.find(f => f.id === connection.fromFolderId);
        const toFolder = folders.find(f => f.id === connection.toFolderId);
        
        if (!fromFolder || !toFolder) return null;

        const dx = toFolder.x - fromFolder.x;
        const dy = toFolder.y - fromFolder.y;
        const length = Math.sqrt(dx * dx + dy * dy);
        const angle = Math.atan2(dy, dx) * 180 / Math.PI;

        return (
          <div
            key={connection.id}
            className="absolute bg-gray-400 dark:bg-gray-600 opacity-60"
            style={{
              left: `${fromFolder.x}px`,
              top: `${fromFolder.y}px`,
              width: `${length}px`,
              height: '2px',
              transform: `rotate(${angle}deg)`,
              transformOrigin: '0 50%',
            }}
          />
        );
      })}
    </div>
  );
});

ConnectionRenderer.displayName = 'ConnectionRenderer';