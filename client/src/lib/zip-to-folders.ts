import JSZip from "jszip";
import { apiRequest } from "./queryClient";
import { processLayoutUpdate } from "@shared/layout-algorithms";

export interface ZipProcessResult {
  folders: any[];
  connections: any[];
}

export async function processZipToFolders(file: File, projectId: string): Promise<ZipProcessResult> {
  try {
    // Validate input file
    if (!file || !file.name.endsWith('.zip')) {
      throw new Error('Invalid ZIP file provided');
    }

    if (file.size > 50 * 1024 * 1024) { // 50MB limit
      throw new Error('ZIP file too large (max 50MB)');
    }

    const zip = new JSZip();
    let zipContent;
    
    try {
      zipContent = await zip.loadAsync(file);
    } catch (zipError) {
      throw new Error('Failed to read ZIP file: corrupted or invalid format');
    }
    
    // Extract all folder paths from ZIP
    const paths: string[] = [];
    
    zipContent.forEach((relativePath, zipEntry) => {
      try {
        // Skip invalid or system files
        if (relativePath.includes('__MACOSX') || relativePath.includes('.DS_Store')) {
          return;
        }

        if (zipEntry.dir) {
          // It's a directory
          const cleanPath = relativePath.replace(/\/$/, ''); // Remove trailing slash
          if (cleanPath.length > 0) {
            paths.push(cleanPath);
          }
        } else {
          // It's a file, add its parent directory path
          const dirPath = relativePath.substring(0, relativePath.lastIndexOf('/'));
          if (dirPath && dirPath.length > 0 && !paths.includes(dirPath)) {
            paths.push(dirPath);
          }
        }
      } catch (entryError) {
        console.warn(`Skipping problematic ZIP entry: ${relativePath}`, entryError);
      }
    });

    // Remove duplicates and sort by depth
    const uniquePaths = Array.from(new Set(paths))
      .filter(path => path.length > 0 && path.length < 500) // Prevent extremely long paths
      .slice(0, 1000); // Limit to 1000 folders max

    if (uniquePaths.length === 0) {
      throw new Error('No valid folder structure found in ZIP file');
    }
    
    // Send paths to backend to create folder structure
    const res = await apiRequest("POST", `/api/process-zip`, {
      paths: uniquePaths,
      projectId
    });

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`Server error ${res.status}: ${errorText || res.statusText}`);
    }

    const result = await res.json();
    
    // Validate response
    if (!result || !Array.isArray(result.folders)) {
      throw new Error('Invalid response from server');
    }

    return {
      folders: result.folders || [],
      connections: result.connections || []
    };
  } catch (error) {
    console.error('ZIP processing error:', error);
    
    // Re-throw with user-friendly message but preserve original error for debugging
    if (error instanceof Error) {
      throw new Error(`ZIP processing failed: ${error.message}`);
    } else {
      throw new Error('ZIP processing failed: Unknown error occurred');
    }
  }
}