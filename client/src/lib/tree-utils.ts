export interface TreeNode {
  name: string;
  path: string;
  children: TreeNode[] | null;
  _children: TreeNode[] | null; // Collapsed children
  depth: number;
}

export interface TreeStatistics {
  totalFolders: number;
  maxDepth: number;
  rootFolders: number;
  visibleFolders: number;
}

export function calculateTreeStatistics(tree: TreeNode): TreeStatistics {
  let totalFolders = 0;
  let maxDepth = 0;
  let visibleFolders = 0;
  
  function traverse(node: TreeNode, isVisible = true) {
    if (node.name !== 'Root') {
      totalFolders++;
      if (isVisible) {
        visibleFolders++;
      }
    }
    maxDepth = Math.max(maxDepth, node.depth);
    
    // Traverse visible children
    if (node.children && isVisible) {
      node.children.forEach(child => traverse(child, true));
    }
    
    // Count hidden children
    if (node._children) {
      node._children.forEach(child => traverse(child, false));
    }
  }
  
  traverse(tree);
  
  const rootFolders = tree.children?.length || 0;
  
  return { totalFolders, maxDepth, rootFolders, visibleFolders };
}

export function expandAllNodes(tree: TreeNode): TreeNode {
  function expand(node: TreeNode): TreeNode {
    const newNode = { ...node };
    
    if (newNode._children) {
      newNode.children = newNode._children.map(expand);
      newNode._children = null;
    } else if (newNode.children) {
      newNode.children = newNode.children.map(expand);
    }
    
    return newNode;
  }
  
  return expand(tree);
}

export function collapseAllNodes(tree: TreeNode): TreeNode {
  function collapse(node: TreeNode): TreeNode {
    const newNode = { ...node };
    
    if (newNode.children && newNode.children.length > 0 && newNode.depth > 0) {
      newNode._children = newNode.children.map(collapse);
      newNode.children = null;
    } else if (newNode.children) {
      newNode.children = newNode.children.map(collapse);
    }
    
    return newNode;
  }
  
  return collapse(tree);
}

export function searchNodes(tree: TreeNode, searchTerm: string): TreeNode[] {
  const matches: TreeNode[] = [];
  
  function search(node: TreeNode) {
    if (node.name.toLowerCase().includes(searchTerm.toLowerCase())) {
      matches.push(node);
    }
    
    const children = node.children || node._children || [];
    children.forEach(search);
  }
  
  search(tree);
  return matches;
}

export function exportTreeToSVG(svgElement: SVGSVGElement): string {
  const serializer = new XMLSerializer();
  return serializer.serializeToString(svgElement);
}

export function exportTreeToPNG(svgElement: SVGSVGElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    if (!ctx) {
      reject(new Error('Could not get canvas context'));
      return;
    }
    
    const svgString = exportTreeToSVG(svgElement);
    const img = new Image();
    
    img.onload = function() {
      canvas.width = svgElement.clientWidth || 800;
      canvas.height = svgElement.clientHeight || 600;
      
      // Fill white background
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      // Draw the SVG
      ctx.drawImage(img, 0, 0);
      
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Failed to create blob'));
        }
      }, 'image/png');
    };
    
    img.onerror = () => reject(new Error('Failed to load SVG'));
    
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.src = url;
  });
}

// Drag and drop utility functions
export function removeNodeFromTree(tree: TreeNode, nodeToRemove: TreeNode): TreeNode {
  function removeFromNode(node: TreeNode): TreeNode {
    if (!node.children && !node._children) return node;
    
    const newNode = { ...node };
    
    if (newNode.children) {
      newNode.children = newNode.children
        .filter(child => child.path !== nodeToRemove.path)
        .map(child => removeFromNode(child));
    }
    
    if (newNode._children) {
      newNode._children = newNode._children
        .filter(child => child.path !== nodeToRemove.path)
        .map(child => removeFromNode(child));
    }
    
    return newNode;
  }
  
  return removeFromNode(tree);
}

export function addNodeToParent(tree: TreeNode, nodeToAdd: TreeNode, targetParent: TreeNode): TreeNode {
  function addToNode(node: TreeNode): TreeNode {
    if (node.path === targetParent.path) {
      const newNode = { ...node };
      const updatedNodeToAdd = { 
        ...nodeToAdd, 
        path: newNode.path ? `${newNode.path}/${nodeToAdd.name}` : nodeToAdd.name,
        depth: newNode.depth + 1
      };
      
      // Update depths of all children recursively
      const updateDepths = (n: TreeNode, newDepth: number): TreeNode => ({
        ...n,
        depth: newDepth,
        children: n.children?.map(child => updateDepths(child, newDepth + 1)) || null,
        _children: n._children?.map(child => updateDepths(child, newDepth + 1)) || null
      });
      
      const finalNodeToAdd = updateDepths(updatedNodeToAdd, newNode.depth + 1);
      
      if (newNode.children) {
        newNode.children = [...newNode.children, finalNodeToAdd];
      } else if (newNode._children) {
        newNode._children = [...newNode._children, finalNodeToAdd];
      } else {
        newNode.children = [finalNodeToAdd];
      }
      
      return newNode;
    }
    
    const newNode = { ...node };
    
    if (newNode.children) {
      newNode.children = newNode.children.map(child => addToNode(child));
    }
    
    if (newNode._children) {
      newNode._children = newNode._children.map(child => addToNode(child));
    }
    
    return newNode;
  }
  
  return addToNode(tree);
}

export function canDropOnTarget(draggedNode: TreeNode, targetNode: TreeNode): boolean {
  // Can't drop the root node
  if (draggedNode.path === '') return false;
  
  // Can't drop on itself
  if (draggedNode.path === targetNode.path) return false;
  
  // Can't drop on a descendant (would create circular reference)
  if (targetNode.path.startsWith(draggedNode.path + '/')) return false;
  
  // Can't drop on current parent (no change would occur)
  const draggedParentPath = draggedNode.path.split('/').slice(0, -1).join('/');
  if (targetNode.path === draggedParentPath) return false;
  
  return true;
}

export function moveNodeInTree(tree: TreeNode, draggedNode: TreeNode, targetParent: TreeNode): TreeNode {
  if (!canDropOnTarget(draggedNode, targetParent)) return tree;
  
  // First remove the node from its current location
  const treeWithoutNode = removeNodeFromTree(tree, draggedNode);
  
  // Then add it to the new parent
  return addNodeToParent(treeWithoutNode, draggedNode, targetParent);
}
