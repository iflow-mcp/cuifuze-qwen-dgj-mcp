import { ToolRegistry, registerTools } from '../src/tools/index';

// Mock ConfigManager and PackageRegistry
const mockConfigManager = {
  readQwenConfig: jest.fn(),
  writeQwenConfig: jest.fn(),
  backupConfig: jest.fn(),
  restoreConfig: jest.fn(),
  validateConfig: jest.fn(),
  mergeMcpServer: jest.fn()
};

const mockRegistry = {
  search: jest.fn(),
  getPackage: jest.fn(),
  getVersions: jest.fn(),
  validatePackage: jest.fn()
};

jest.mock('../src/config/manager', () => {
  return {
    ConfigManager: jest.fn().mockImplementation(() => mockConfigManager)
  };
});

jest.mock('../src/registry/registry', () => {
  return {
    PackageRegistry: jest.fn().mockImplementation(() => mockRegistry)
  };
});

describe('Tools', () => {
  let toolRegistry: ToolRegistry;

  beforeAll(() => {
    toolRegistry = new ToolRegistry();
    registerTools(toolRegistry);
  });

  afterEach(() => {
    // Clear all mocks after each test
    jest.clearAllMocks();
  });

  it('should list all registered tools', () => {
    const tools = toolRegistry.list();
    const toolNames = tools.map(tool => tool.name);
    
    expect(toolNames).toContain('search_mcp_packages');
    expect(toolNames).toContain('get_mcp_package');
    expect(toolNames).toContain('install_mcp_package');
    expect(toolNames).toContain('uninstall_mcp_package');
    expect(toolNames).toContain('list_installed_mcp');
    expect(toolNames).toContain('health_check_mcp');
  });

  it('should handle search_mcp_packages tool', async () => {
    const tool = toolRegistry.get('search_mcp_packages');
    expect(tool).toBeDefined();

    // Mock the registry search method
    mockRegistry.search.mockResolvedValueOnce([
      {
        name: 'test-package',
        version: '1.0.0',
        description: 'A test package',
        author: 'test-author',
        mcp: {
          command: 'test-command'
        }
      }
    ]);

    const result = await tool!.handler(
      { query: 'test' },
      { configManager: mockConfigManager, registry: mockRegistry }
    );

    expect(result.content[0].type).toBe('text');
    expect(result.content[0].text).toContain('test-package@1.0.0');
    expect(mockRegistry.search).toHaveBeenCalledWith('test', { limit: undefined });
  });

  it('should handle get_mcp_package tool', async () => {
    const tool = toolRegistry.get('get_mcp_package');
    expect(tool).toBeDefined();

    // Mock the registry getPackage method
    mockRegistry.getPackage.mockResolvedValueOnce({
      name: 'test-package',
      version: '1.0.0',
      description: 'A test package',
      author: 'test-author',
      repository: 'https://github.com/test/test-package',
      homepage: 'https://test-package.example.com',
      license: 'MIT',
      keywords: ['test', 'package'],
      mcp: {
        command: 'test-command',
        args: ['--verbose'],
        env: { 'TEST_ENV': 'value' },
        cwd: '/test/cwd'
      }
    });

    const result = await tool!.handler(
      { name: 'test-package' },
      { configManager: mockConfigManager, registry: mockRegistry }
    );

    expect(result.content[0].type).toBe('text');
    expect(result.content[0].text).toContain('名称: test-package');
    expect(result.content[0].text).toContain('版本: 1.0.0');
    expect(result.content[0].text).toContain('仓库: https://github.com/test/test-package');
    expect(mockRegistry.getPackage).toHaveBeenCalledWith('test-package', undefined);
  });

  it('should handle list_installed_mcp tool', async () => {
    const tool = toolRegistry.get('list_installed_mcp');
    expect(tool).toBeDefined();

    // Mock the config manager readQwenConfig method
    mockConfigManager.readQwenConfig.mockResolvedValueOnce({
      mcpServers: {
        'test-package': {
          command: 'test-command'
        },
        'another-package': {
          command: 'another-command'
        }
      }
    });

    const result = await tool!.handler(
      {},
      { configManager: mockConfigManager, registry: mockRegistry }
    );

    expect(result.content[0].type).toBe('text');
    expect(result.content[0].text).toContain('test-package');
    expect(result.content[0].text).toContain('another-package');
    expect(mockConfigManager.readQwenConfig).toHaveBeenCalled();
  });

  it('should handle uninstall_mcp_package tool', async () => {
    const tool = toolRegistry.get('uninstall_mcp_package');
    expect(tool).toBeDefined();

    const result = await tool!.handler(
      { name: 'test-package' },
      { configManager: mockConfigManager, registry: mockRegistry }
    );

    expect(result.content[0].type).toBe('text');
    expect(result.content[0].text).toContain('成功卸载包: test-package');
    // Note: In a real implementation, we would also test that the config manager methods are called
    // to remove the package from the config.
  });
  
  it('should handle install_mcp_package tool with environment checks', async () => {
    const tool = toolRegistry.get('install_mcp_package');
    expect(tool).toBeDefined();

    // Mock the registry getPackage method
    mockRegistry.getPackage.mockResolvedValueOnce({
      name: 'test-package',
      version: '1.0.0',
      description: 'A test package',
      author: 'test-author',
      mcp: {
        command: 'node', // Use 'node' as it's likely to be available
        args: ['index.js'],
        env: { 'TEST_ENV': 'value' }
      }
    });
    
    // Mock registry validatePackage method
    mockRegistry.validatePackage.mockReturnValue(true);
    
    // Mock configManager methods
    mockConfigManager.backupConfig.mockResolvedValueOnce('/path/to/backup');
    mockConfigManager.mergeMcpServer.mockResolvedValueOnce(undefined);

    const result = await tool!.handler(
      { name: 'test-package' },
      { configManager: mockConfigManager, registry: mockRegistry }
    );

    expect(result.content[0].type).toBe('text');
    // The result should contain information about environment checks
    expect(result.content[0].text).toContain('环境检查完成');
    expect(result.content[0].text).toContain('成功安装包: test-package@1.0.0');
    expect(mockRegistry.getPackage).toHaveBeenCalledWith('test-package', undefined);
    expect(mockConfigManager.backupConfig).toHaveBeenCalled();
    expect(mockConfigManager.mergeMcpServer).toHaveBeenCalledWith('test-package', {
      command: 'node',
      args: ['index.js'],
      env: { 'TEST_ENV': 'value' },
      cwd: undefined
    });
  });
});