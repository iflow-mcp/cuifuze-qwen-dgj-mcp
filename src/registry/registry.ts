import { PackageRegistry as IPackageRegistry } from './interface.js';
import { MCPPackage, SearchOptions } from '../types/index.js';
import { GitHubIndexSource } from './sources/github-index';
import { LocalJsonSource } from './sources/local-json';
import { GitHubRepoSource } from './sources/github-repo';
import { BuiltinSource } from './sources/builtin';

// 定义 Registry 配置
interface RegistryConfig {
  sources: {
    githubIndex?: {
      url: string;
      cacheTtl?: number;
    };
    localJson?: {
      filePath: string;
      cacheTtl?: number;
    };
    githubRepo?: {
      owner: string;
      repo: string;
    };
  };
}

export class PackageRegistry implements IPackageRegistry {
  private sources: IPackageRegistry[] = [];

  constructor(config: RegistryConfig) {
    // Initialize sources based on config
    // 0) Built-in defaults (always available)
    this.sources.push(new BuiltinSource());
    if (config.sources.githubIndex) {
      this.sources.push(new GitHubIndexSource(config.sources.githubIndex));
    }
    
    if (config.sources.localJson) {
      this.sources.push(new LocalJsonSource(config.sources.localJson));
    }
    
    if (config.sources.githubRepo) {
      this.sources.push(new GitHubRepoSource(config.sources.githubRepo));
    }
  }

  async search(query: string, options?: SearchOptions): Promise<MCPPackage[]> {
    // Query all sources in parallel
    const results = await Promise.allSettled(
      this.sources.map(source => source.search(query, options))
    );
    
    // Collect successful results and handle failures
    const allPackages: MCPPackage[] = [];
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        allPackages.push(...result.value);
      } else {
        console.warn(`Search failed for source ${index}:`, result.reason);
      }
    });
    
    // Deduplicate packages by name, keeping the first one found (based on source order)
    const uniquePackages = this.deduplicatePackages(allPackages);
    
    // Sort results (simple sort by name for now)
    uniquePackages.sort((a, b) => a.name.localeCompare(b.name));
    
    // Apply final limit and offset if specified
    const limit = options?.limit || 50;
    const offset = options?.offset || 0;
    return uniquePackages.slice(offset, offset + limit);
  }

  async getPackage(name: string, version?: string): Promise<MCPPackage> {
    // Try to get package from each source until one succeeds
    for (const source of this.sources) {
      try {
        const pkg = await source.getPackage(name, version);
        return pkg;
      } catch (error) {
        // Continue to next source if not found or other error
        console.warn(`Failed to get package ${name} from source:`, error);
      }
    }
    
    // If no source has the package, throw an error
    throw new Error(`Package not found: ${name}`);
  }

  async getVersions(name: string): Promise<string[]> {
    // Try to get versions from each source
    for (const source of this.sources) {
      try {
        const versions = await source.getVersions(name);
        if (versions.length > 0) {
          return versions;
        }
      } catch (error) {
        // Continue to next source if not found or other error
        console.warn(`Failed to get versions for ${name} from source:`, error);
      }
    }
    
    // If no source has versions, return empty array
    return [];
  }

  validatePackage(pkg: MCPPackage): boolean {
    // Validate using the first source's validation logic
    // In a more sophisticated implementation, we might want to validate against a global schema
    if (this.sources.length > 0) {
      return this.sources[0].validatePackage(pkg);
    }
    
    // Fallback validation: allow stdio or http shapes
    const m: any = pkg.mcp as any;
    return !!(pkg.name && pkg.version && pkg.description && pkg.author && (m?.command || m?.httpUrl));
  }

  // --- Helper Methods ---

  private deduplicatePackages(packages: MCPPackage[]): MCPPackage[] {
    const seen = new Map<string, MCPPackage>();
    
    // Iterate through packages in the order they were received
    // The order of `packages` array preserves the order of sources from Promise.allSettled
    for (const pkg of packages) {
      if (!seen.has(pkg.name)) {
        // If we haven't seen this package name yet, add it
        seen.set(pkg.name, pkg);
      }
      // If we have seen it, we ignore it (thus keeping the first one)
    }
    
    return Array.from(seen.values());
  }
}