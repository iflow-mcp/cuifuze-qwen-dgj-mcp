import { ConfigManager } from '../src/config/manager';
import * as fs from 'fs-extra';
import * as os from 'os';
import * as path from 'path';
import * as fsPromises from 'fs/promises';

// Helper function to check if a path exists (for tests)
async function pathExists(filePath: string): Promise<boolean> {
  try {
    await fsPromises.access(filePath);
    return true;
  } catch {
    return false;
  }
}

// Mock for os.homedir
jest.mock('os', () => {
  const actualOs = jest.requireActual('os');
  return {
    ...actualOs,
    homedir: jest.fn(),
  };
});

describe('ConfigManager', () => {
  let configManager: ConfigManager;
  let testConfigDir: string;

  beforeAll(() => {
    // Mock os.homedir to use a temporary directory for tests
    testConfigDir = path.join(os.tmpdir(), `qwen-mcp-test-${Date.now()}`);
    fs.ensureDirSync(testConfigDir);
    
    // Set up the mock
    (os.homedir as jest.Mock).mockReturnValue(testConfigDir);
    
    configManager = new ConfigManager();
  });

  afterAll(() => {
    // Clean up test directory
    fs.removeSync(testConfigDir);
  });

  afterEach(async () => {
    // Clean up config file and backups after each test
    const configPath = path.join(testConfigDir, '.qwen', 'settings.json');
    if (await pathExists(configPath)) {
      fs.removeSync(configPath);
    }
    const backupDir = path.dirname(configPath);
    try {
      // Check if directory exists before trying to read it
      if (await pathExists(backupDir)) {
        const files = await fs.promises.readdir(backupDir);
        for (const file of files) {
          if (file.startsWith('settings.json')) {
            fs.removeSync(path.join(backupDir, file));
          }
        }
      }
    } catch (error) {
      // Ignore errors during cleanup
      console.warn('Cleanup error:', error);
    }
  });

  it('should create default config if file does not exist', async () => {
    const config = await configManager.readQwenConfig();
    expect(config).toEqual({ mcpServers: {} });
  });

  it('should read existing valid config', async () => {
    const configPath = path.join(testConfigDir, '.qwen', 'settings.json');
    const validConfig = {
      mcpServers: {
        'test-server': {
          command: 'node',
          args: ['index.js'],
          env: { NODE_ENV: 'test' }
        }
      },
      someOtherSetting: 'value'
    };
    
    await fs.ensureDir(path.dirname(configPath));
    await fs.writeJson(configPath, validConfig);

    const config = await configManager.readQwenConfig();
    expect(config).toEqual(validConfig);
  });

  it('should backup corrupt config and return default', async () => {
    const configPath = path.join(testConfigDir, '.qwen', 'settings.json');
    const corruptData = '{ invalid json }';
    
    await fs.ensureDir(path.dirname(configPath));
    await fs.writeFile(configPath, corruptData);

    const config = await configManager.readQwenConfig();
    
    // Should return default config
    expect(config).toEqual({ mcpServers: {} });
    
    // Should have created a .corrupt backup
    const backupDir = path.dirname(configPath);
    // Check if directory exists before trying to read it
    if (await pathExists(backupDir)) {
      const files = await fs.promises.readdir(backupDir);
      const corruptBackup = files.find((file: string) => file.includes('.corrupt'));
      expect(corruptBackup).toBeDefined();
    }
  });

  it('should validate config and reject invalid schema', async () => {
    const invalidConfig: any = {
      mcpServers: {
        'test-server': {
          // Missing required 'command' field
          args: ['index.js']
        }
      }
    };

    await expect(configManager.writeQwenConfig(invalidConfig)).rejects.toThrow('Config validation failed');
  });

  it('should write valid config atomically and create backup if file existed', async () => {
    const configPath = path.join(testConfigDir, '.qwen', 'settings.json');
    const initialConfig = {
      mcpServers: {
        'initial-server': {
          command: 'echo',
          args: ['hello']
        }
      }
    };
    
    // First, create an initial config file
    await fs.ensureDir(path.dirname(configPath));
    await fs.writeJson(configPath, initialConfig);
    
    const validConfig = {
      mcpServers: {
        'test-server': {
          command: 'node',
          args: ['index.js'],
          env: { NODE_ENV: 'test' }
        }
      }
    };

    await configManager.writeQwenConfig(validConfig);
    
    const writtenConfig = await fs.readJson(configPath);
    expect(writtenConfig).toEqual(validConfig);
    
    // Check if a backup was created
    const backupDir = path.dirname(configPath);
    const files = await fs.promises.readdir(backupDir);
    const backup = files.find((file: string) => file.startsWith('settings.json.bak-'));
    expect(backup).toBeDefined();
  });

  it('should merge mcp server config correctly', async () => {
    const initialConfig = {
      mcpServers: {
        'test-server': {
          command: 'node',
          args: ['index.js'],
          env: { NODE_ENV: 'production' }
        }
      }
    };
    
    const configPath = path.join(testConfigDir, '.qwen', 'settings.json');
    await fs.ensureDir(path.dirname(configPath));
    await fs.writeJson(configPath, initialConfig);

    await configManager.mergeMcpServer('test-server', {
      command: 'node', // command is required
      args: ['new-index.js'],
      env: { NEW_VAR: 'value' }
    });

    const updatedConfig = await configManager.readQwenConfig();
    expect(updatedConfig.mcpServers!['test-server']).toEqual({
      command: 'node',
      args: ['new-index.js'],
      env: { 
        NODE_ENV: 'production',
        NEW_VAR: 'value'
      }
    });
  });

  it('should cleanup old backups', async () => {
    const configPath = path.join(testConfigDir, '.qwen', 'settings.json');
    const validConfig = { mcpServers: {} };
    
    await fs.ensureDir(path.dirname(configPath));
    await fs.writeJson(configPath, validConfig);

    // Create 12 backups
    for (let i = 0; i < 12; i++) {
      await configManager.backupConfig();
      // Wait a bit to ensure different timestamps
      await new Promise(resolve => setTimeout(resolve, 10));
    }

    const backupDir = path.dirname(configPath);
    // Check if directory exists before trying to read it
    if (await pathExists(backupDir)) {
      const files = await fs.promises.readdir(backupDir);
      const backups = files.filter((file: string) => file.startsWith('settings.json.bak-'));
      
      // Should only keep the 10 most recent backups
      expect(backups.length).toBe(10);
    }
  });
});