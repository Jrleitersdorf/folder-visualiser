import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertFolderSchema, insertConnectionSchema, insertRoleSchema, insertRolePermissionSchema } from "@shared/schema";
import { processLayoutUpdate } from "@shared/layout-algorithms";
import ExcelJS from 'exceljs';
import { join } from 'path';
import { tmpdir } from 'os';
import { randomUUID } from 'crypto';



// Simple vertical layout
function applyVerticalTreeLayout(folders: any[]): any[] {
  if (folders.length === 0) return [];
  
  console.log('Applying simple vertical layout to', folders.length, 'folders');
  
  // Build hierarchy
  const folderMap = new Map(folders.map((f: any) => [f.id, { ...f, children: [] as any[] }]));
  const roots: any[] = [];
  
  folders.forEach((folder: any) => {
    const node = folderMap.get(folder.id)!;
    if (folder.parentId && folderMap.has(folder.parentId)) {
      folderMap.get(folder.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  });
  
  const layoutResults: any[] = [];
  const startX = 300;
  const startY = 100;
  const levelHeight = 150;
  const nodeSpacing = 200;
  
  let rootX = startX;
  
  roots.forEach((root: any) => {
    root.x = rootX;
    root.y = startY;
    layoutResults.push({ ...root });
    
    const layoutSubtree = (node: any, x: number, y: number): number => {
      const childY = y + levelHeight;
      let childX = x - (node.children.length - 1) * nodeSpacing / 2;
      
      node.children?.forEach((child: any) => {
        child.x = childX;
        child.y = childY;
        layoutResults.push({ ...child });
        
        const subtreeWidth = layoutSubtree(child, childX, childY);
        childX += subtreeWidth + nodeSpacing;
      });
      
      return node.children?.length * nodeSpacing || nodeSpacing;
    };
    
    const treeWidth = layoutSubtree(root, rootX, startY);
    rootX += treeWidth + 100; // Space between trees
  });
  
  return layoutResults;
}

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);

  // Get all folders for a project
  app.get("/api/folders/:projectId", async (req, res) => {
    try {
      const { projectId } = req.params;
      const folders = await storage.getFolders(projectId);
      res.json(folders);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch folders" });
    }
  });

  // Create a new folder
  app.post("/api/folders", async (req, res) => {
    try {
      const folderData = insertFolderSchema.parse(req.body);
      const folder = await storage.createFolder(folderData);
      res.json(folder);
    } catch (error) {
      res.status(400).json({ error: "Invalid folder data" });
    }
  });

  // Update folder position
  app.patch("/api/folders/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      const folder = await storage.updateFolder(parseInt(id), updates);
      if (!folder) {
        return res.status(404).json({ error: "Folder not found" });
      }
      res.json(folder);
    } catch (error) {
      res.status(500).json({ error: "Failed to update folder" });
    }
  });

  // Delete folder
  app.delete("/api/folders/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const folderId = parseInt(id);
      
      // Delete connections first
      await storage.deleteConnectionsByFolder(folderId);
      
      // Delete folder
      const success = await storage.deleteFolder(folderId);
      if (!success) {
        return res.status(404).json({ error: "Folder not found" });
      }
      
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete folder" });
    }
  });

  // Get all connections for a project
  app.get("/api/connections/:projectId", async (req, res) => {
    try {
      const { projectId } = req.params;
      const connections = await storage.getConnections(projectId);
      res.json(connections);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch connections" });
    }
  });

  // Create a new connection
  app.post("/api/connections", async (req, res) => {
    try {
      const connectionData = insertConnectionSchema.parse(req.body);
      const connection = await storage.createConnection(connectionData);
      res.json(connection);
    } catch (error) {
      res.status(400).json({ error: "Invalid connection data" });
    }
  });

  // Delete connection
  app.delete("/api/connections/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const success = await storage.deleteConnection(parseInt(id));
      if (!success) {
        return res.status(404).json({ error: "Connection not found" });
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete connection" });
    }
  });

  // Radial layout endpoint using shared algorithm
  app.post("/api/apply-radial-layout/:projectId", async (req, res) => {
    try {
      const { projectId } = req.params;
      
      const folders = await storage.getFolders(projectId);
      if (folders.length === 0) {
        return res.json({ folders: [], connections: [] });
      }

      console.log(`Applying radial layout to ${folders.length} folders`);
      
      const layoutUpdates = processLayoutUpdate(folders, 'radial');
      
      // Use bulk update for better performance with large datasets
      console.log(`Bulk updating ${layoutUpdates.length} folder positions`);
      await storage.bulkUpdateFolders(layoutUpdates);
      
      const finalFolders = await storage.getFolders(projectId);
      const connections = await storage.getConnections(projectId);
      
      res.json({ folders: finalFolders, connections });
    } catch (error) {
      console.error('Radial layout error:', error);
      res.status(500).json({ error: "Failed to apply radial layout" });
    }
  });

  // Vertical layout endpoint using shared algorithm
  app.post("/api/apply-vertical-layout/:projectId", async (req, res) => {
    try {
      const { projectId } = req.params;
      
      const folders = await storage.getFolders(projectId);
      if (folders.length === 0) {
        return res.json({ folders: [], connections: [] });
      }

      console.log(`Applying vertical layout to ${folders.length} folders`);
      
      const layoutUpdates = processLayoutUpdate(folders, 'vertical');
      
      // Update positions
      for (const update of layoutUpdates) {
        await storage.updateFolder(update.id, {
          x: update.x,
          y: update.y
        });
      }
      
      const finalFolders = await storage.getFolders(projectId);
      const connections = await storage.getConnections(projectId);
      
      res.json({ folders: finalFolders, connections });
    } catch (error) {
      console.error('Vertical layout error:', error);
      res.status(500).json({ error: "Failed to apply vertical layout" });
    }
  });

  // Role management endpoints
  app.get("/api/roles", async (req, res) => {
    try {
      const roles = await storage.getRoles();
      res.json(roles);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch roles" });
    }
  });

  app.post("/api/roles", async (req, res) => {
    try {
      const roleData = insertRoleSchema.parse(req.body);
      const role = await storage.createRole(roleData);
      res.json(role);
    } catch (error) {
      res.status(400).json({ error: "Invalid role data" });
    }
  });

  app.patch("/api/roles/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      const role = await storage.updateRole(parseInt(id), updates);
      if (!role) {
        return res.status(404).json({ error: "Role not found" });
      }
      res.json(role);
    } catch (error) {
      res.status(500).json({ error: "Failed to update role" });
    }
  });

  app.delete("/api/roles/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const success = await storage.deleteRole(parseInt(id));
      if (!success) {
        return res.status(404).json({ error: "Role not found" });
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete role" });
    }
  });

  // Role permissions endpoints
  app.get("/api/permissions/:roleId", async (req, res) => {
    try {
      const { roleId } = req.params;
      const permissions = await storage.getRolePermissions(parseInt(roleId));
      res.json(permissions);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch permissions" });
    }
  });

  app.get("/api/permissions", async (req, res) => {
    try {
      const { projectId } = req.query;
      if (!projectId) {
        return res.status(400).json({ error: "Project ID required" });
      }
      const permissions = await storage.getRolePermissionsByProject(projectId as string);
      res.json(permissions);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch permissions" });
    }
  });

  app.post("/api/permissions/:roleId", async (req, res) => {
    try {
      const { roleId } = req.params;
      const permissions = req.body.permissions || [];
      
      const validatedPermissions = permissions.map((p: any) => 
        insertRolePermissionSchema.parse({ ...p, roleId: parseInt(roleId) })
      );
      
      await storage.setRolePermissions(parseInt(roleId), validatedPermissions);
      res.json({ success: true });
    } catch (error) {
      res.status(400).json({ error: "Invalid permission data" });
    }
  });

  // Process ZIP file and create folder structure
  app.post("/api/process-zip", async (req, res) => {
    try {
      const { paths, projectId } = req.body;

      // Filter out macOS system folders
      const filteredPaths = paths.filter((path: string) => 
        !path.includes('__MACOSX') && 
        !path.includes('.DS_Store') &&
        !path.startsWith('._')
      );

      // Build complete folder structure map
      const folderStructure = new Map<string, {
        name: string;
        parentPath: string | null;
        depth: number;
      }>();

      // Process all paths to build structure
      for (const path of filteredPaths) {
        const parts = path.split('/').filter(Boolean);
        let currentPath = '';
        
        for (let i = 0; i < parts.length; i++) {
          const part = parts[i];
          const parentPath = currentPath || null;
          currentPath = currentPath ? `${currentPath}/${part}` : part;
          
          if (!folderStructure.has(currentPath)) {
            folderStructure.set(currentPath, {
              name: part,
              parentPath,
              depth: i
            });
          }
        }
      }

      // Create folders with proper hierarchical tree layout
      const folders: any[] = [];
      const connections: any[] = [];
      const folderMap = new Map<string, number>();
      
      // Sort by depth to ensure parents are created first
      const sortedFolders = Array.from(folderStructure.entries())
        .sort(([, a], [, b]) => a.depth - b.depth);

      // First pass: Create all folders with temporary positions and proper parent relationships
      for (const [fullPath, folderInfo] of sortedFolders) {
        try {
          // Find parent folder ID if this folder has a parent
          let parentId = null;
          if (folderInfo.parentPath) {
            parentId = folderMap.get(folderInfo.parentPath) || null;
          }

          const folderData = {
            name: folderInfo.name,
            projectId: projectId,
            x: 0, // Temporary position
            y: 0, // Temporary position
            parentId: parentId
          };

          const folder = await storage.createFolder(folderData);
          folders.push(folder);
          folderMap.set(fullPath, folder.id);
        } catch (error) {
          console.error(`Failed to create folder for path ${fullPath}:`, error);
          // Continue processing even if individual folder creation fails
        }
      }

      // Second pass: Apply radial layout using shared algorithm
      console.log(`Applying radial layout to ${folders.length} folders`);
      const layoutUpdates = processLayoutUpdate(folders, 'radial');
      
      // Third pass: Update positions and create connections
      for (const update of layoutUpdates) {
        await storage.updateFolder(update.id, {
          x: update.x,
          y: update.y
        });
      }
      
      // Create connections between parent and child folders
      const connectionPromises = folders
        .filter(folder => folder.parentId)
        .map(async (folder) => {
          try {
            const connectionData = {
              fromFolderId: folder.parentId,
              toFolderId: folder.id,
              projectId: projectId
            };
            return await storage.createConnection(connectionData);
          } catch (connectionError) {
            console.error(`Failed to create connection for folder ${folder.id}:`, connectionError);
            return null;
          }
        });

      const createdConnections = await Promise.all(connectionPromises);
      connections.push(...createdConnections.filter(c => c !== null));

      // Get final folders with updated positions
      const finalFolders = await storage.getFolders(projectId);
      
      console.log(`Successfully processed ${finalFolders.length} folders and ${connections.length} connections`);

      // Return both folders and connections
      res.json({ folders: finalFolders, connections });
    } catch (error) {
      console.error('ZIP processing error:', error);
      res.status(500).json({ error: "Failed to process ZIP file" });
    }
  });

  // Excel export endpoint
  app.get("/api/export-excel/:projectId", async (req, res) => {
    try {
      const { projectId } = req.params;
      const folders = await storage.getFolders(projectId);
      const connections = await storage.getConnections(projectId);
      
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Folder Structure');
      
      worksheet.columns = [
        { header: 'ID', key: 'id', width: 10 },
        { header: 'Name', key: 'name', width: 30 },
        { header: 'Parent ID', key: 'parentId', width: 15 },
        { header: 'X Position', key: 'x', width: 15 },
        { header: 'Y Position', key: 'y', width: 15 },
        { header: 'Project ID', key: 'projectId', width: 20 }
      ];
      
      folders.forEach(folder => {
        worksheet.addRow(folder);
      });
      
      const filename = `folder-structure-${projectId}-${Date.now()}.xlsx`;
      const filepath = join(tmpdir(), filename);
      
      await workbook.xlsx.writeFile(filepath);
      
      res.download(filepath, filename, (err) => {
        if (err) {
          console.error('Download error:', err);
        }
      });
    } catch (error) {
      console.error('Excel export error:', error);
      res.status(500).json({ error: "Failed to export Excel file" });
    }
  });

  // Clear all data for a project
  app.delete("/api/projects/:projectId/clear", async (req, res) => {
    try {
      const { projectId } = req.params;
      
      // Get all folders and connections for the project
      const folders = await storage.getFolders(projectId);
      const connections = await storage.getConnections(projectId);
      
      // Delete all connections first
      await Promise.all(
        connections.map(connection => storage.deleteConnection(connection.id))
      );
      
      // Delete all folders
      await Promise.all(
        folders.map(folder => storage.deleteFolder(folder.id))
      );
      
      res.json({ 
        message: "All data cleared successfully", 
        deleted: { folders: folders.length, connections: connections.length } 
      });
    } catch (error) {
      console.error('Clear all error:', error);
      res.status(500).json({ error: "Failed to clear all data" });
    }
  });

  return httpServer;
}