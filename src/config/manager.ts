import * as path from 'path';
import * as os from 'os';
import * as fs from 'fs-extra';
import * as fsPromises from 'fs/promises';
import { ConfigManager as IConfigManager } from './interface.js';
import { QwenSettings } from '../types/index.js';
// 使用相对路径导入，并让 TypeScript/Jest 解析
import SchemaValidator from './validator';

// Helper function to check if a path exists
async function pathExists(filePath: string): Promise<boolean> {
  try {
    await fsPromises.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export class ConfigManager implements IConfigManager {
  private readonly configPath: string;
  private readonly validator: SchemaValidator;

  constructor() {
    // qwen-code配置文件路径
    this.configPath = path.join(os.homedir(), '.qwen', 'settings.json');
    this.validator = new SchemaValidator();
  }

  async readQwenConfig(): Promise<QwenSettings> {
    try {
      if (!(await pathExists(this.configPath))) {
        // 若文件不存在则返回默认对象
        return { mcpServers: {} };
      }

      const data = await fsPromises.readFile(this.configPath, 'utf-8');
      const config = JSON.parse(data);

      // Schema 校验
      if (!this.validator.validate(config)) {
        console.warn(`Invalid config file at ${this.configPath}. Validation errors:`, this.validator.getErrors());
        // 备份为 .corrupt 并返回默认配置
        await this.backupCorruptConfig(this.configPath, data);
        return { mcpServers: {} };
      }

      return config;
    } catch (error: any) {
      console.error(`Error reading config file: ${error.message}`);
      // 备份为 .corrupt 并返回默认配置
      try {
        if (await pathExists(this.configPath)) {
          const data = await fsPromises.readFile(this.configPath, 'utf-8');
          await this.backupCorruptConfig(this.configPath, data);
        }
      } catch (backupError) {
        console.error(`Failed to backup corrupt config: ${backupError}`);
      }
      return { mcpServers: {} };
    }
  }

  async writeQwenConfig(config: QwenSettings): Promise<void> {
    // 先 validateConfig
    if (!this.validateConfig(config)) {
      throw new Error('Config validation failed');
    }

    // 落盘前进行 backupConfig
    await this.backupConfig();

    // 使用原子写（写到临时文件 -> rename）
    await this.atomicWrite(this.configPath, JSON.stringify(config, null, 2));
  }

  async backupConfig(): Promise<string> {
    if (!(await pathExists(this.configPath))) {
      // 如果原文件不存在，无需备份
      return '';
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = `${this.configPath}.bak-${timestamp}`;

    await fsPromises.copyFile(this.configPath, backupPath);
    
    // 自动清理：仅保留最近 N=10 个备份
    await this.cleanupOldBackups();
    
    return backupPath;
  }

  async restoreConfig(backupPath: string): Promise<void> {
    if (!(await pathExists(backupPath))) {
      throw new Error(`Backup file not found: ${backupPath}`);
    }

    // 校验备份文件
    try {
      const data = await fsPromises.readFile(backupPath, 'utf-8');
      const config = JSON.parse(data);
      if (!this.validator.validate(config)) {
        throw new Error('Backup config is invalid');
      }
    } catch (error: any) {
      throw new Error(`Backup file is corrupt: ${error.message}`);
    }

    // 覆盖写回
    await fsPromises.copyFile(backupPath, this.configPath);
  }

  validateConfig(config: QwenSettings): boolean {
    return this.validator.validate(config);
  }

  // --- Helper Methods ---

  private async backupCorruptConfig(originalPath: string, data: string): Promise<void> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = `${originalPath}.corrupt-${timestamp}`;
    await fsPromises.writeFile(backupPath, data, 'utf-8');
    console.log(`Corrupt config backed up to: ${backupPath}`);
  }

  private async atomicWrite(filePath: string, data: string): Promise<void> {
    const tempPath = `${filePath}.tmp`;
    await fsPromises.writeFile(tempPath, data, 'utf-8');
    await fsPromises.rename(tempPath, filePath);
  }

  private async cleanupOldBackups(): Promise<void> {
    const dir = path.dirname(this.configPath);
    const basename = path.basename(this.configPath);
    const backupPattern = new RegExp(`^${basename}\\.bak-`);

    try {
      const files = await fsPromises.readdir(dir);
      const backupFiles = files
        .filter(file => backupPattern.test(file))
        .map(file => ({
          name: file,
          path: path.join(dir, file),
          time: fs.statSync(path.join(dir, file)).mtime.getTime()
        }))
        .sort((a, b) => b.time - a.time); // 按时间倒序排列

      // 保留最近 N=10 个备份
      const N = 10;
      if (backupFiles.length > N) {
        const filesToDelete = backupFiles.slice(N);
        for (const file of filesToDelete) {
          await fsPromises.unlink(file.path);
          console.log(`Deleted old backup: ${file.path}`);
        }
      }
    } catch (error) {
      console.error('Error during backup cleanup:', error);
    }
  }

  /**
   * Merge or add an MCP server configuration.
   * @param name The name of the MCP server.
   * @param config The configuration for the MCP server.
   */
  async mergeMcpServer(name: string, config: NonNullable<QwenSettings['mcpServers']>[string]): Promise<void> {
    const currentConfig = await this.readQwenConfig();
    
    // If mcpServers doesn't exist, create it
    if (!currentConfig.mcpServers) {
      currentConfig.mcpServers = {};
    }
    
    // Merge the new configuration with the existing one (if any)
    const currentServerConfig: any = currentConfig.mcpServers[name] || {};
    const mergedConfig: any = {
      ...currentServerConfig,
      ...config,
    };
    // Special handling for env when stdio shape is used
    const currentEnv = (currentServerConfig && 'env' in currentServerConfig) ? currentServerConfig.env : undefined;
    const incomingEnv = (config && 'env' in (config as any)) ? (config as any).env : undefined;
    if (currentEnv || incomingEnv) {
      mergedConfig.env = { ...(currentEnv || {}), ...(incomingEnv || {}) };
    }
    
    // Update the configuration
    currentConfig.mcpServers[name] = mergedConfig;
    
    // Write the updated configuration
    await this.writeQwenConfig(currentConfig);
  }
}