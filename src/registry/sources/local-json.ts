import * as fs from 'fs-extra';
import * as path from 'path';
import { MCPPackage } from '../../types/index.js';
import { PackageRegistry, SearchOptions } from '../interface.js';
import InMemoryCache from '../cache';

// 定义本地 JSON 数据源的配置
interface LocalJsonSourceConfig {
  filePath: string; // Path to the local JSON file
  cacheTtl?: number; // Cache TTL in milliseconds (default 10 minutes)
}

export class LocalJsonSource implements PackageRegistry {
  private readonly config: LocalJsonSourceConfig;
  private readonly cache: InMemoryCache<MCPPackage[]>;

  constructor(config: LocalJsonSourceConfig) {
    this.config = {
      cacheTtl: 10 * 60 * 1000, // Default 10 minutes
      ...config
    };
    
    this.cache = new InMemoryCache<MCPPackage[]>();
  }

  async search(query: string, options?: SearchOptions): Promise<MCPPackage[]> {
    const packages = await this.loadPackages();
    return this.filterAndSort(packages, query, options);
  }

  async getPackage(name: string, version?: string): Promise<MCPPackage> {
    const packages = await this.loadPackages();
    const pkg = packages.find(p => p.name === name);
    if (!pkg) {
      throw new Error(`Package not found: ${name}`);
    }
    // If version is specified, check if it matches
    if (version && pkg.version !== version) {
      // For simplicity, we don't handle multiple versions in this source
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
    return !!(pkg.name && pkg.version && pkg.description && (m?.command || m?.httpUrl));
  }

  // --- Helper Methods ---

  private async loadPackages(): Promise<MCPPackage[]> {
    const cacheKey = 'packages';
    const cached = this.cache.get(cacheKey);
    
    if (cached) {
      return cached;
    }
    
    try {
      const rawData = await fs.readFile(this.config.filePath, 'utf-8');
      const jsonData = JSON.parse(rawData);
      
      // Assume the JSON is an array of MCPPackage objects
      let packages: MCPPackage[] = [];
      if (Array.isArray(jsonData)) {
        packages = jsonData;
      } else if (jsonData.packages && Array.isArray(jsonData.packages)) {
        // Or it could be an object with a 'packages' array
        packages = jsonData.packages;
      } else {
        throw new Error('Invalid JSON format: expected an array of packages or an object with a "packages" array');
      }
      
      // Validate packages
      const validPackages = packages.filter(pkg => this.validatePackage(pkg));
      
      // Update cache
      this.cache.set(cacheKey, validPackages, this.config.cacheTtl!);
      
      return validPackages;
    } catch (error: any) {
      console.error(`Failed to load local JSON from ${this.config.filePath}:`, error.message);
      
      // Re-throw the error
      throw error;
    }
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