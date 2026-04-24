/**
 * Shared Layout Optimization Algorithms
 * Used by both ZIP upload processing and auto-layout button
 * Inspired by D3.js radial tree layouts with simple dot + label approach
 */

export interface LayoutNode {
  id: number;
  name: string;
  parentId?: number | null;
  children: LayoutNode[];
  x: number;
  y: number;
  depth: number;
}

export interface LayoutResult {
  nodes: LayoutNode[];
  bounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  };
}

/**
 * Collision-free radial tree layout with proper arc containment
 */
export function applyRadialLayout(folders: any[]): LayoutResult {
  if (folders.length === 0) {
    return { nodes: [], bounds: { minX: 0, maxX: 0, minY: 0, maxY: 0 } };
  }

  console.log(`Collision-free radial layout for ${folders.length} folders`);

  // Build tree structure
  const nodeMap = new Map<number, LayoutNode>();
  const rootNodes: LayoutNode[] = [];

  // Create all nodes first
  folders.forEach(folder => {
    const node: LayoutNode = {
      id: folder.id,
      name: folder.name,
      parentId: folder.parentId,
      children: [],
      x: 0,
      y: 0,
      depth: 0
    };
    nodeMap.set(folder.id, node);
  });

  // Build parent-child relationships
  folders.forEach(folder => {
    const node = nodeMap.get(folder.id)!;
    if (folder.parentId && nodeMap.has(folder.parentId)) {
      const parent = nodeMap.get(folder.parentId)!;
      parent.children.push(node);
    } else {
      rootNodes.push(node);
    }
  });

  const centerX = 0;
  const centerY = 0;
  const baseRadius = 250; // Base radius per level
  const textPadding = 80; // Extra space for text labels
  const minAngleSeparation = 0.15; // Minimum angle between nodes to prevent text overlap

  // Calculate the total number of descendants for arc allocation
  const countDescendants = (node: LayoutNode): number => {
    if (node.children.length === 0) return 1;
    return node.children.reduce((sum, child) => sum + countDescendants(child), 0);
  };

  // Recursive layout function with strict arc containment
  const layoutSubtree = (
    node: LayoutNode, 
    parentAngle: number, 
    arcStart: number, 
    arcEnd: number, 
    depth: number
  ) => {
    node.depth = depth;
    
    if (depth === 0) {
      // Root at center
      node.x = centerX;
      node.y = centerY;
    } else {
      // Position within parent's arc
      const radius = depth * baseRadius;
      node.x = centerX + radius * Math.cos(parentAngle);
      node.y = centerY + radius * Math.sin(parentAngle);
    }

    // Layout children if any
    if (node.children.length > 0) {
      const childDepth = depth + 1;
      const arcWidth = arcEnd - arcStart;
      
      // Calculate weight for each child based on descendants
      const childWeights = node.children.map(child => countDescendants(child));
      const totalWeight = childWeights.reduce((sum, weight) => sum + weight, 0);
      
      // Add separation between children to prevent text overlap
      const numSeparations = Math.max(0, node.children.length - 1);
      const totalSeparation = numSeparations * minAngleSeparation;
      const usableArc = Math.max(0, arcWidth - totalSeparation);
      
      let currentAngle = arcStart;
      
      node.children.forEach((child, index) => {
        // Allocate arc proportional to descendant count
        const childArcWidth = (childWeights[index] / totalWeight) * usableArc;
        const childStart = currentAngle;
        const childEnd = currentAngle + childArcWidth;
        const childMidAngle = (childStart + childEnd) / 2;
        
        layoutSubtree(child, childMidAngle, childStart, childEnd, childDepth);
        
        currentAngle = childEnd + minAngleSeparation;
      });
    }
  };

  // Layout root nodes
  if (rootNodes.length === 1) {
    layoutSubtree(rootNodes[0], 0, 0, 2 * Math.PI, 0);
  } else {
    // Multiple roots - each gets equal arc
    const rootArcWidth = (2 * Math.PI) / rootNodes.length;
    rootNodes.forEach((root, index) => {
      const rootStart = index * rootArcWidth;
      const rootEnd = (index + 1) * rootArcWidth;
      const rootMidAngle = (rootStart + rootEnd) / 2;
      layoutSubtree(root, rootMidAngle, rootStart, rootEnd, 0);
    });
  }

  // Advanced collision detection and resolution
  const allNodes = Array.from(nodeMap.values());
  
  // Text collision detection (consider text width)
  const resolveTextCollisions = () => {
    let hasCollisions = false;
    const maxTextWidth = 120; // Estimated max text width
    
    for (let i = 0; i < allNodes.length; i++) {
      for (let j = i + 1; j < allNodes.length; j++) {
        const nodeA = allNodes[i];
        const nodeB = allNodes[j];
        
        // Only check nodes at same depth for text overlap
        if (nodeA.depth === nodeB.depth && nodeA.depth > 0) {
          const angleA = Math.atan2(nodeA.y, nodeA.x);
          const angleB = Math.atan2(nodeB.y, nodeB.x);
          const angleDiff = Math.abs(angleA - angleB);
          const normalizedDiff = Math.min(angleDiff, 2 * Math.PI - angleDiff);
          
          const radius = nodeA.depth * baseRadius;
          const minAngleForText = (maxTextWidth / radius) + 0.1; // Add buffer
          
          if (normalizedDiff < minAngleForText) {
            hasCollisions = true;
            
            // Push nodes apart by adjusting their angles
            const avgAngle = (angleA + angleB) / 2;
            const pushAngle = minAngleForText / 2;
            
            const newAngleA = avgAngle - pushAngle;
            const newAngleB = avgAngle + pushAngle;
            
            nodeA.x = centerX + radius * Math.cos(newAngleA);
            nodeA.y = centerY + radius * Math.sin(newAngleA);
            nodeB.x = centerX + radius * Math.cos(newAngleB);
            nodeB.y = centerY + radius * Math.sin(newAngleB);
          }
        }
      }
    }
    return hasCollisions;
  };

  // Resolve text collisions
  let iterations = 0;
  while (resolveTextCollisions() && iterations < 3) {
    iterations++;
  }

  console.log(`Positioned ${nodeMap.size} nodes with ${iterations} collision resolution passes`);

  // Calculate bounds including text space
  let minX = centerX, maxX = centerX, minY = centerY, maxY = centerY;
  
  allNodes.forEach(node => {
    const textWidth = 100; // Approximate text width
    minX = Math.min(minX, node.x - textWidth);
    maxX = Math.max(maxX, node.x + textWidth);
    minY = Math.min(minY, node.y - 20);
    maxY = Math.max(maxY, node.y + 20);
  });

  return {
    nodes: allNodes,
    bounds: {
      minX: minX - textPadding,
      maxX: maxX + textPadding,
      minY: minY - textPadding,
      maxY: maxY + textPadding
    }
  };
}

/**
 * Simple vertical tree layout
 */
export function applyVerticalLayout(folders: any[]): LayoutResult {
  if (folders.length === 0) {
    return { nodes: [], bounds: { minX: 0, maxX: 0, minY: 0, maxY: 0 } };
  }

  // Build hierarchy
  const nodeMap = new Map<number, LayoutNode>();
  const roots: LayoutNode[] = [];

  folders.forEach(folder => {
    nodeMap.set(folder.id, {
      id: folder.id,
      name: folder.name,
      parentId: folder.parentId,
      children: [],
      x: 0,
      y: 0,
      depth: 0
    });
  });

  folders.forEach(folder => {
    const node = nodeMap.get(folder.id)!;
    if (folder.parentId && nodeMap.has(folder.parentId)) {
      nodeMap.get(folder.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  });

  const results: LayoutNode[] = [];
  const startY = 100;
  const levelHeight = 150;
  const nodeSpacing = 200;
  let currentRootX = 300;

  roots.forEach(root => {
    root.x = currentRootX;
    root.y = startY;
    root.depth = 0;
    results.push(root);

    const layoutSubtree = (node: LayoutNode, x: number, y: number, depth: number): number => {
      node.depth = depth;
      const childY = y + levelHeight;
      let childX = x - (node.children.length - 1) * nodeSpacing / 2;
      let totalWidth = 0;

      node.children.forEach(child => {
        child.x = childX;
        child.y = childY;
        results.push(child);
        
        const subtreeWidth = layoutSubtree(child, childX, childY, depth + 1);
        childX += Math.max(subtreeWidth, nodeSpacing);
        totalWidth += Math.max(subtreeWidth, nodeSpacing);
      });

      return Math.max(totalWidth, nodeSpacing);
    };

    const treeWidth = layoutSubtree(root, currentRootX, startY, 0);
    currentRootX += treeWidth + 100;
  });

  const bounds = {
    minX: Math.min(...results.map(n => n.x)) - 100,
    maxX: Math.max(...results.map(n => n.x)) + 100,
    minY: Math.min(...results.map(n => n.y)) - 50,
    maxY: Math.max(...results.map(n => n.y)) + 50
  };

  return { nodes: results, bounds };
}

/**
 * Apply layout and return folder update data
 */
export function processLayoutUpdate(folders: any[], layoutType: 'radial' | 'vertical') {
  const layout = layoutType === 'radial' 
    ? applyRadialLayout(folders)
    : applyVerticalLayout(folders);

  return layout.nodes.map(node => ({
    id: node.id,
    x: node.x,
    y: node.y
  }));
}