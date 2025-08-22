import { QwenSettings } from '../types/index.js';

export interface ConfigManager {
  // 读取qwen-code配置
  readQwenConfig(): Promise<QwenSettings>;
  
  // 写入qwen-code配置
  writeQwenConfig(config: QwenSettings): Promise<void>;
  
  // 备份配置
  backupConfig(): Promise<string>;
  
  // 恢复配置
  restoreConfig(backupPath: string): Promise<void>;
  
  // 验证配置
  validateConfig(config: QwenSettings): boolean;
  
  // Merge or add an MCP server configuration
  mergeMcpServer(name: string, config: NonNullable<QwenSettings['mcpServers']>[string]): Promise<void>;
}