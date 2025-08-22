import axios, { AxiosInstance } from 'axios';
import { MCPPackage } from '../../types/index.js';
import { PackageRegistry, SearchOptions } from '../interface.js';
import InMemoryCache from '../cache';

// 定义 GitHub Index JSON 数据源的配置
interface GitHubIndexSourceConfig {
  url: string; // e.g., 'https://raw.githubusercontent.com/user/repo/main/index.json'
  cacheTtl?: number; // Cache TTL in milliseconds (default 10 minutes)
}

export class GitHubIndexSource implements PackageRegistry {
  private readonly axios: AxiosInstance;
  private readonly config: GitHubIndexSourceConfig;
  private readonly cache: InMemoryCache<MCPPackage[]>;

  constructor(config: GitHubIndexSourceConfig) {
    this.config = {
      cacheTtl: 10 * 60 * 1000, // Default 10 minutes
      ...config
    };
    
    this.axios = axios.create({
      timeout: 10000, // 10 second timeout
      headers: {
        'User-Agent': 'qwen-mcp-manager'
      }
    });
    
    this.cache = new InMemoryCache<MCPPackage[]>();
  }

  async search(query: string, options?: SearchOptions): Promise<MCPPackage[]> {
    const packages = await this.fetchIndex();
    return this.filterAndSort(packages, query, options);
  }

  async getPackage(name: string, version?: string): Promise<MCPPackage> {
    const packages = await this.fetchIndex();
    const pkg = packages.find(p => p.name === name);
    if (!pkg) {
      throw new Error(`Package not found: ${name}`);
    }
    // If version is specified, check if it matches
    if (version && pkg.version !== version) {
      // For simplicity, we don't handle multiple versions in this source
      // A more advanced implementation might fetch version-specific metadata
      throw new Error(`Version ${version} not found for package ${name} in this source`);
    }
    return pkg;
  }

  async getVersions(name: string): Promise<string[]> {
    // This source only provides latest version info
    const pkg = await this.getPackage(name);
    return [pkg.version];
  }

  validatePackage(pkg: MCPPackage): boolean {
    // Basic validation - allow stdio or http forms
    const m: any = pkg.mcp as any;
    const ok = !!(pkg.name && pkg.version && pkg.description && (m?.command || m?.httpUrl));
    return ok;
  }

  // --- Helper Methods ---

  private async fetchIndex(): Promise<MCPPackage[]> {
    const cacheKey = 'index';
    const cached = this.cache.get(cacheKey);
    
    if (cached) {
      // Return cached data
      return cached;
    }
    
    // Exponential backoff retry logic
    const maxRetries = 3;
    const baseDelay = 1000; // 1 second
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const response = await this.axios.get(this.config.url);
        const packages: MCPPackage[] = response.data;
        
        // Validate packages
        const validPackages = packages.filter(pkg => this.validatePackage(pkg));
        
        // Update cache
        this.cache.set(cacheKey, validPackages, this.config.cacheTtl!);
        
        return validPackages;
      } catch (error: any) {
        console.error(`Failed to fetch GitHub index from ${this.config.url} (attempt ${attempt + 1}/${maxRetries + 1}):`, error.message);
        
        // If this was the last attempt, re-throw the error
        if (attempt === maxRetries) {
          throw error;
        }
        
        // Calculate delay with exponential backoff and jitter
        const delay = baseDelay * Math.pow(2, attempt) + Math.random() * 1000;
        console.log(`Retrying in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
    
    // This line should never be reached, but TypeScript requires it
    throw new Error('Unreachable code');
  }

  private filterAndSort(packages: MCPPackage[], query: string, options?: SearchOptions): MCPPackage[] {
    let filtered = packages;
    
    if (query) {
      const lowerQuery = query.toLowerCase();
      filtered = packages.filter(pkg => 
        pkg.name.toLowerCase().includes(lowerQuery) ||
        pkg.description?.toLowerCase().includes(lowerQuery) ||
        pkg.keywords?.some(kw => kw.toLowerCase().includes(lowerQuery))
      );
    }
    
    // Simple sorting: first by name match, then by description match
    filtered.sort((a, b) => {
      const aNameMatch = a.name.toLowerCase().includes(query.toLowerCase()) ? 1 : 0;
      const bNameMatch = b.name.toLowerCase().includes(query.toLowerCase()) ? 1 : 0;
      
      if (aNameMatch !== bNameMatch) {
        return bNameMatch - aNameMatch; // Name match first
      }
      
      const aDescMatch = a.description?.toLowerCase().includes(query.toLowerCase()) ? 1 : 0;
      const bDescMatch = b.description?.toLowerCase().includes(query.toLowerCase()) ? 1 : 0;
      
      return bDescMatch - aDescMatch; // Then description match
    });
    
    // Apply limit and offset
    const limit = options?.limit || 20;
    const offset = options?.offset || 0;
    
    return filtered.slice(offset, offset + limit);
  }
}