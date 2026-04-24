import { 
  users, 
  folders,
  connections,
  roles,
  rolePermissions,
  type User, 
  type InsertUser, 
  type Folder, 
  type InsertFolder, 
  type Connection, 
  type InsertConnection,
  type Role,
  type InsertRole,
  type RolePermission,
  type InsertRolePermission
} from "@shared/schema";
import { db } from "./db";
import { eq, and, or } from "drizzle-orm";

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  getFolders(projectId: string): Promise<Folder[]>;
  createFolder(folder: InsertFolder): Promise<Folder>;
  updateFolder(id: number, updates: Partial<Folder>): Promise<Folder | undefined>;
  bulkUpdateFolders(updates: Array<{id: number, x: number, y: number}>): Promise<void>;
  deleteFolder(id: number): Promise<boolean>;
  
  getConnections(projectId: string): Promise<Connection[]>;
  createConnection(connection: InsertConnection): Promise<Connection>;
  deleteConnection(id: number): Promise<boolean>;
  deleteConnectionsByFolder(folderId: number): Promise<void>;
  
  getRoles(): Promise<Role[]>;
  createRole(role: InsertRole): Promise<Role>;
  updateRole(id: number, updates: Partial<Role>): Promise<Role | undefined>;
  deleteRole(id: number): Promise<boolean>;
  
  getRolePermissions(roleId: number): Promise<RolePermission[]>;
  setRolePermissions(roleId: number, permissions: InsertRolePermission[]): Promise<void>;
  getRolePermissionsByProject(projectId: string): Promise<RolePermission[]>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  async getFolders(projectId: string): Promise<Folder[]> {
    return await db.select().from(folders).where(eq(folders.projectId, projectId));
  }

  async createFolder(insertFolder: InsertFolder): Promise<Folder> {
    const [folder] = await db
      .insert(folders)
      .values(insertFolder)
      .returning();
    return folder;
  }

  async updateFolder(id: number, updates: Partial<Folder>): Promise<Folder | undefined> {
    const [folder] = await db
      .update(folders)
      .set(updates)
      .where(eq(folders.id, id))
      .returning();
    return folder || undefined;
  }

  async bulkUpdateFolders(updates: Array<{id: number, x: number, y: number}>): Promise<void> {
    // Use a transaction for bulk updates
    await db.transaction(async (tx) => {
      for (const update of updates) {
        await tx
          .update(folders)
          .set({ x: update.x, y: update.y })
          .where(eq(folders.id, update.id));
      }
    });
  }

  async deleteFolder(id: number): Promise<boolean> {
    const result = await db.delete(folders).where(eq(folders.id, id));
    return (result.rowCount || 0) > 0;
  }

  async getConnections(projectId: string): Promise<Connection[]> {
    return await db.select().from(connections).where(eq(connections.projectId, projectId));
  }

  async createConnection(insertConnection: InsertConnection): Promise<Connection> {
    const [connection] = await db
      .insert(connections)
      .values(insertConnection)
      .returning();
    return connection;
  }

  async deleteConnection(id: number): Promise<boolean> {
    const result = await db.delete(connections).where(eq(connections.id, id));
    return (result.rowCount || 0) > 0;
  }

  async deleteConnectionsByFolder(folderId: number): Promise<void> {
    await db.delete(connections).where(
      or(
        eq(connections.fromFolderId, folderId),
        eq(connections.toFolderId, folderId)
      )
    );
  }

  async getRoles(): Promise<Role[]> {
    return await db.select().from(roles);
  }

  async createRole(insertRole: InsertRole): Promise<Role> {
    const [role] = await db
      .insert(roles)
      .values(insertRole)
      .returning();
    return role;
  }

  async updateRole(id: number, updates: Partial<Role>): Promise<Role | undefined> {
    const [role] = await db
      .update(roles)
      .set(updates)
      .where(eq(roles.id, id))
      .returning();
    return role || undefined;
  }

  async deleteRole(id: number): Promise<boolean> {
    const result = await db.delete(roles).where(eq(roles.id, id));
    return (result.rowCount || 0) > 0;
  }

  async getRolePermissions(roleId: number): Promise<RolePermission[]> {
    return await db.select().from(rolePermissions).where(eq(rolePermissions.roleId, roleId));
  }

  async setRolePermissions(roleId: number, permissions: InsertRolePermission[]): Promise<void> {
    // Delete existing permissions for this role
    await db.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));
    
    // Insert new permissions
    if (permissions.length > 0) {
      await db.insert(rolePermissions).values(permissions);
    }
  }

  async getRolePermissionsByProject(projectId: string): Promise<RolePermission[]> {
    return await db.select().from(rolePermissions).where(eq(rolePermissions.projectId, projectId));
  }
}

export const storage = new DatabaseStorage();