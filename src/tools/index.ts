import { MCPManagerServer } from '../index.js';
import { ConfigManager } from '../config/interface.js';
import { PackageRegistry } from '../registry/interface.js';

export interface ToolHandler {
  name: string;
  description: string;
  inputSchema: any;
  handler: (args: any, context: ToolContext) => Promise<any>;
}

export interface ToolContext {
  configManager: ConfigManager;
  registry: PackageRegistry;
}

export class ToolRegistry {
  private tools: Map<string, ToolHandler> = new Map();

  register(tool: ToolHandler) {
    this.tools.set(tool.name, tool);
  }

  get(name: string): ToolHandler | undefined {
    return this.tools.get(name);
  }

  list(): ToolHandler[] {
    return Array.from(this.tools.values());
  }
}

// Import tool handlers
import { searchMcpPackages } from './search_mcp_packages';
import { getMcpPackage } from './get_mcp_package';
import { installMcpPackage } from './install_mcp_package';
import { uninstallMcpPackage } from './uninstall_mcp_package';
import { listInstalledMcp } from './list_installed_mcp';
import { healthCheckMcp } from './health_check_mcp';

// Load schemas
import * as fs from 'fs';
import * as path from 'path';

function loadSchema(schemaName: string) {
  try {
    const schemaPath = path.join(__dirname, 'schemas', `${schemaName}.json`);
    const schemaData = fs.readFileSync(schemaPath, 'utf-8');
    return JSON.parse(schemaData);
  } catch (error) {
    console.error(`Failed to load schema for ${schemaName}:`, error);
    return {}; // Return an empty schema if loading fails
  }
}

// Assign schemas to tools
searchMcpPackages.inputSchema = loadSchema('search_mcp_packages');
getMcpPackage.inputSchema = loadSchema('get_mcp_package');
installMcpPackage.inputSchema = loadSchema('install_mcp_package');
uninstallMcpPackage.inputSchema = loadSchema('uninstall_mcp_package');
listInstalledMcp.inputSchema = loadSchema('list_installed_mcp');
healthCheckMcp.inputSchema = loadSchema('health_check_mcp');

// Tool registration
export function registerTools(registry: ToolRegistry) {
  registry.register(searchMcpPackages);
  registry.register(getMcpPackage);
  registry.register(installMcpPackage);
  registry.register(uninstallMcpPackage);
  registry.register(listInstalledMcp);
  registry.register(healthCheckMcp);
}