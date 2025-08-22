// src/core/audit.ts

import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

// Define the structure of an audit log entry
export interface AuditLogEntry {
  timestamp: number; // Unix timestamp in milliseconds
  action: string; // e.g., 'install', 'uninstall', 'update'
  package: string; // Package name
  version?: string; // Package version
  status: 'started' | 'success' | 'failed' | 'rollback'; // Status of the action
  errorCode?: string; // Error code if the action failed
  errorMessage?: string; // Error message if the action failed
  backupPath?: string; // Path to the backup file if one was created
  details?: any; // Any additional details
}

/**
 * AuditLogger is responsible for writing audit log entries to a file.
 * It ensures that log entries are written in a thread-safe manner.
 */
export class AuditLogger {
  private readonly logFilePath: string;
  private isWriting: boolean = false;
  private writeQueue: string[] = [];

  constructor(logDirectory?: string) {
    // Determine the log file path
    const logDir = logDirectory || path.join(os.homedir(), '.qwen', 'mcp-manager');
    this.logFilePath = path.join(logDir, 'audit.log');
    
    // Ensure the log directory exists
    fs.mkdir(logDir, { recursive: true }).catch(err => {
      console.error(`Failed to create audit log directory ${logDir}:`, err);
    });
  }

  /**
   * Log an entry to the audit log.
   * @param entry The audit log entry to write.
   */
  async log(entry: AuditLogEntry): Promise<void> {
    // Create a JSON Lines formatted string (each entry is on a separate line)
    const logEntry = JSON.stringify({
      ...entry,
      timestamp: entry.timestamp || Date.now() // Use current time if not provided
    });
    
    // Add to the write queue
    this.writeQueue.push(logEntry);
    
    // Process the queue if we're not already writing
    if (!this.isWriting) {
      await this.processQueue();
    }
  }

  /**
   * Process the write queue.
   */
  private async processQueue(): Promise<void> {
    this.isWriting = true;
    
    while (this.writeQueue.length > 0) {
      const entry = this.writeQueue.shift();
      if (entry) {
        try {
          // Append the entry to the log file
          await fs.appendFile(this.logFilePath, entry + '\n', 'utf8');
        } catch (error) {
          console.error(`Failed to write to audit log ${this.logFilePath}:`, error);
          // In a production environment, you might want to have a fallback mechanism
          // e.g., write to a different location or send to a remote logging service
        }
      }
    }
    
    this.isWriting = false;
  }
}

// Create a default instance of the audit logger
const defaultAuditLogger = new AuditLogger();

// Export a function to easily log entries using the default logger
export async function logAudit(entry: AuditLogEntry): Promise<void> {
  await defaultAuditLogger.log(entry);
}