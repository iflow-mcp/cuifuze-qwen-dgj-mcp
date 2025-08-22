import { PackageRegistry as IPackageRegistry } from '../interface.js';
import { MCPPackage, SearchOptions } from '../../types/index.js';

export class BuiltinSource implements IPackageRegistry {
  private readonly packages: MCPPackage[];

  constructor() {
    this.packages = [
      {
        name: 'playwright',
        version: 'latest',
        description: 'Playwright MCP server',
        author: 'community',
        keywords: ['playwright', 'browser', 'automation', 'mcp'],
        mcp: {
          command: 'npx',
          args: ['@playwright/mcp@latest']
        }
      },
      {
        name: 'context7',
        version: 'latest',
        description: 'Context7 MCP (Upstash package)',
        author: 'Upstash',
        keywords: ['context7', 'upstash', 'cloud', 'mcp'],
        mcp: {
          command: 'npx',
          args: ['-y', '@upstash/context7-mcp']
        }
      },
      {
        name: 'sequential-thinking',
        version: 'latest',
        description: 'Sequential thinking MCP server',
        author: 'MCP',
        keywords: ['reasoning', 'sequential', 'mcp'],
        mcp: {
          command: 'npx',
          args: ['-y', '@modelcontextprotocol/server-sequential-thinking']
        }
      }
    ];
  }

  async search(query: string, options?: SearchOptions): Promise<MCPPackage[]> {
    return this.filterAndSort(this.packages, query, options);
  }

  async getPackage(name: string): Promise<MCPPackage> {
    const pkg = this.packages.find(p => p.name === name);
    if (!pkg) throw new Error(`Package not found: ${name}`);
    return pkg;
  }

  async getVersions(name: string): Promise<string[]> {
    return ['latest'];
  }

  validatePackage(pkg: MCPPackage): boolean {
    if ('httpUrl' in (pkg.mcp as any)) {
      return !!(pkg.name && pkg.version && pkg.description && (pkg.mcp as any).httpUrl);
    }
    return !!(pkg.name && pkg.version && pkg.description && (pkg.mcp as any).command);
  }

  private filterAndSort(packages: MCPPackage[], query?: string, options?: SearchOptions): MCPPackage[] {
    let filtered = packages;
    if (query) {
      const lower = query.toLowerCase();
      filtered = packages.filter(
        p => p.name.toLowerCase().includes(lower)
          || p.description?.toLowerCase().includes(lower)
          || p.keywords?.some(k => k.toLowerCase().includes(lower))
      );
    }
    const limit = options?.limit ?? 20;
    const offset = options?.offset ?? 0;
    return filtered.slice(offset, offset + limit);
  }
}
