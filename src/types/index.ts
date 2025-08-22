// MCP包元数据接口
export type MCPStdioConfig = {
  command: string;
  args?: string[];
  env?: Record<string, string>;
  cwd?: string;
};

export type MCPHttpConfig = {
  httpUrl: string;
  headers?: Record<string, string>;
};

export type MCPConfig = MCPStdioConfig | MCPHttpConfig;

export interface MCPPackage {
  name: string;
  version: string;
  description: string;
  author: string;
  repository?: string;
  homepage?: string;
  license?: string;
  keywords?: string[];
  
  // MCP特定配置
  mcp: MCPConfig;
  
  // 依赖信息
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  
  // 安装相关
  install?: {
    preInstall?: string[];
    postInstall?: string[];
    uninstall?: string[];
  };
}

// qwen-code settings.json结构
export interface QwenSettings {
  mcpServers?: Record<string, (
    {
      command: string;
      args?: string[];
      env?: Record<string, string>;
      cwd?: string;
    } | {
      httpUrl: string;
      headers?: Record<string, string>;
    }
  )>;
  [key: string]: any;
}

// 安装状态
export interface InstallStatus {
  package: string;
  version: string;
  status: 'installing' | 'installed' | 'failed' | 'uninstalled';
  timestamp: number;
  error?: string;
}

// 搜索选项
export interface SearchOptions {
  limit?: number;
  offset?: number;
  category?: string;
  author?: string;
}