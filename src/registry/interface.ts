import { MCPPackage } from '../types/index.js';

export interface PackageRegistry {
  // 搜索包
  search(query: string, options?: SearchOptions): Promise<MCPPackage[]>;
  
  // 获取包详情
  getPackage(name: string, version?: string): Promise<MCPPackage>;
  
  // 获取包的所有版本
  getVersions(name: string): Promise<string[]>;
  
  // 验证包
  validatePackage(pkg: MCPPackage): boolean;
}

export interface SearchOptions {
  limit?: number;
  offset?: number;
  category?: string;
  author?: string;
}