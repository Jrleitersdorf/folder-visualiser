import { unzip } from 'fflate';

export interface TreeNode {
  name: string;
  path: string;
  children: TreeNode[] | null;
  _children: TreeNode[] | null;
  depth: number;
}

export interface ProcessedZipData {
  tree: TreeNode;
  statistics: {
    totalFolders: number;
    maxDepth: number;
    rootFolders: number;
  };
}

export interface WorkerMessage {
  type: 'PROCESS_ZIP' | 'PROGRESS' | 'SUCCESS' | 'ERROR';
  data?: any;
  progress?: number;
  message?: string;
}

// Listen for messages from main thread
self.onmessage = async (event: MessageEvent<{ type: string; data: ArrayBuffer }>) => {
  const { type, data } = event.data;
  
  if (type === 'PROCESS_ZIP') {
    try {
      await processZipInWorker(data);
    } catch (error) {
      postMessage({
        type: 'ERROR',
        message: error instanceof Error ? error.message : 'Unknown error processing ZIP'
      } as WorkerMessage);
    }
  }
};

async function processZipInWorker(zipData: ArrayBuffer): Promise<void> {
  try {
    postMessage({ type: 'PROGRESS', progress: 10, message: 'Extracting ZIP file...' } as WorkerMessage);
    
    // Use fflate for fast, streaming ZIP extraction
    const uint8Array = new Uint8Array(zipData);
    
    const files = await new Promise<Record<string, Uint8Array>>((resolve, reject) => {
      unzip(uint8Array, (err, unzipped) => {
        if (err) {
          reject(new Error(`Failed to extract ZIP: ${err.message}`));
        } else {
          resolve(unzipped);
        }
      });
    });

    postMessage({ type: 'PROGRESS', progress: 30, message: 'Analyzing folder structure...' } as WorkerMessage);
    
    // Extract folder paths and filter out macOS artifacts
    const folderPaths = new Set<string>();
    const fileEntries = Object.keys(files);
    
    fileEntries.forEach((path, index) => {
      // Progress update every 100 files
      if (index % 100 === 0) {
        const progress = 30 + (index / fileEntries.length) * 30;
        postMessage({ 
          type: 'PROGRESS', 
          progress, 
          message: `Processing ${index}/${fileEntries.length} entries...` 
        } as WorkerMessage);
      }
      
      // Skip macOS artifacts
      if (path.includes('__MACOSX') || path.includes('.DS_Store')) {
        return;
      }
      
      // Extract directory paths
      const pathParts = path.split('/');
      for (let i = 1; i < pathParts.length; i++) {
        const dirPath = pathParts.slice(0, i).join('/');
        if (dirPath && !dirPath.endsWith('.')) {
          folderPaths.add(dirPath);
        }
      }
      
      // If this is a directory entry, add it
      if (path.endsWith('/')) {
        const cleanPath = path.replace(/\/$/, '');
        if (cleanPath && !cleanPath.includes('__MACOSX') && !cleanPath.includes('.DS_Store')) {
          folderPaths.add(cleanPath);
        }
      }
    });

    postMessage({ type: 'PROGRESS', progress: 60, message: 'Building tree structure...' } as WorkerMessage);
    
    if (folderPaths.size === 0) {
      throw new Error('No valid folder structure found in ZIP file');
    }

    // Build tree structure efficiently
    const tree = buildTreeFromPaths(Array.from(folderPaths));
    
    postMessage({ type: 'PROGRESS', progress: 80, message: 'Calculating statistics...' } as WorkerMessage);
    
    // Calculate statistics
    const statistics = calculateStatistics(tree);
    
    postMessage({ type: 'PROGRESS', progress: 100, message: 'Processing complete!' } as WorkerMessage);
    
    // Send final result
    postMessage({
      type: 'SUCCESS',
      data: { tree, statistics }
    } as WorkerMessage);
    
  } catch (error) {
    throw new Error(`ZIP processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

function buildTreeFromPaths(paths: string[]): TreeNode {
  // Find the common root
  const sortedPaths = paths.sort();
  const firstPath = sortedPaths[0];
  const rootName = firstPath ? firstPath.split('/')[0] : 'Root';
  
  const root: TreeNode = {
    name: rootName,
    path: '',
    children: [],
    _children: null,
    depth: 0
  };

  const nodeMap = new Map<string, TreeNode>();
  nodeMap.set('', root);

  // Sort paths by depth to ensure parents are created before children
  const pathsByDepth = paths.sort((a, b) => {
    const aDepth = a.split('/').length;
    const bDepth = b.split('/').length;
    return aDepth - bDepth;
  });

  pathsByDepth.forEach(path => {
    const parts = path.split('/').filter(part => part.trim() !== '');
    let currentPath = '';
    
    // Skip the root part since we already have it
    parts.slice(1).forEach((part, index) => {
      const parentPath = currentPath;
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      
      if (!nodeMap.has(currentPath)) {
        const parent = nodeMap.get(parentPath);
        if (parent) {
          const node: TreeNode = {
            name: part,
            path: currentPath,
            children: [],
            _children: null,
            depth: index + 1
          };
          
          parent.children = parent.children || [];
          parent.children.push(node);
          nodeMap.set(currentPath, node);
          
          // Collapse deep nodes initially for performance
          if (node.depth >= 3) {
            node._children = node.children;
            node.children = null;
          }
        }
      }
    });
  });

  return root;
}

function calculateStatistics(tree: TreeNode): { totalFolders: number; maxDepth: number; rootFolders: number } {
  let totalFolders = 0;
  let maxDepth = 0;
  
  function traverse(node: TreeNode) {
    if (node.name !== tree.name) { // Don't count the root
      totalFolders++;
    }
    maxDepth = Math.max(maxDepth, node.depth);
    
    const children = node.children || node._children || [];
    children.forEach(traverse);
  }
  
  traverse(tree);
  
  const rootFolders = tree.children?.length || 0;
  
  return { totalFolders, maxDepth, rootFolders };
}