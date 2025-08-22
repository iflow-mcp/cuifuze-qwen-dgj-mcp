import * as fs from 'fs-extra';
import * as os from 'os';
import * as path from 'path';
import { PackageRegistry } from '../src/registry/registry';
import { GitHubIndexSource } from '../src/registry/sources/github-index';
import { LocalJsonSource } from '../src/registry/sources/local-json';
import { MCPPackage } from '../src/types/index';
import InMemoryCache from '../src/registry/cache';

// Mock for axios
jest.mock('axios');
import axios from 'axios';

describe('PackageRegistry', () => {
  let testDir: string;
  
  beforeAll(() => {
    testDir = path.join(os.tmpdir(), `qwen-mcp-registry-test-${Date.now()}`);
    fs.ensureDirSync(testDir);
  });

  afterAll(() => {
    fs.removeSync(testDir);
  });

  beforeEach(() => {
    // Clear all mocks before each test
    jest.clearAllMocks();
  });

  it('should aggregate results from multiple sources', async () => {
    // Mock GitHub Index source response
    const mockAxiosInstance = {
      get: jest.fn().mockResolvedValueOnce({
        data: [
          {
            name: 'pkg1',
            version: '1.0.0',
            description: 'Package 1',
            author: 'author1',
            mcp: { command: 'node' }
          }
        ]
      })
    };
    (axios.create as jest.Mock).mockReturnValue(mockAxiosInstance);

    // Create a local JSON file
    const localJsonPath = path.join(testDir, 'packages.json');
    const localPackages: MCPPackage[] = [
      {
        name: 'pkg2',
        version: '2.0.0',
        description: 'Package 2',
        author: 'author2',
        mcp: { command: 'python' }
      }
    ];
    await fs.writeJson(localJsonPath, localPackages);

    const registry = new PackageRegistry({
      sources: {
        githubIndex: {
          url: 'https://example.com/index.json'
        },
        localJson: {
          filePath: localJsonPath
        }
      }
    });

    const results = await registry.search('pkg');
    expect(results).toHaveLength(2);
    // The order might vary, so check if both packages are present
    const names = results.map(p => p.name);
    expect(names).toContain('pkg1');
    expect(names).toContain('pkg2');
  });

  it('should deduplicate packages by name', async () => {
    // Mock GitHub Index source response with duplicate
    const mockAxiosInstance = {
      get: jest.fn().mockResolvedValueOnce({
        data: [
          {
            name: 'pkg1',
            version: '1.0.0',
            description: 'Package 1',
            author: 'author1',
            mcp: { command: 'node' }
          }
        ]
      })
    };
    (axios.create as jest.Mock).mockReturnValue(mockAxiosInstance);

    // Create a local JSON file with the same package
    const localJsonPath = path.join(testDir, 'packages.json');
    const localPackages: MCPPackage[] = [
      {
        name: 'pkg1', // Same name as in GitHub index
        version: '1.1.0', // Different version
        description: 'Package 1 (local)',
        author: 'author1',
        mcp: { command: 'node' }
      }
    ];
    await fs.writeJson(localJsonPath, localPackages);

    const registry = new PackageRegistry({
      sources: {
        githubIndex: {
          url: 'https://example.com/index.json'
        },
        localJson: {
          filePath: localJsonPath
        }
      }
    });

    const results = await registry.search('pkg');
    // Should only have one package with name 'pkg1'
    expect(results).toHaveLength(1);
    // The first one found should be returned (from GitHub Index)
    // Note: The order of sources in the registry determines which one is "first".
    // In our implementation, GitHubIndexSource is added first, so it should be returned.
    // Since the GitHub Index source is mocked to return version '1.0.0',
    // we expect this version.
    expect(results[0].version).toBe('1.0.0');
  });

  it('should get package from any source', async () => {
    // Mock GitHub Index source response
    const mockAxiosInstance = {
      get: jest.fn().mockResolvedValueOnce({
        data: [
          {
            name: 'pkg1',
            version: '1.0.0',
            description: 'Package 1',
            author: 'author1',
            mcp: { command: 'node' }
          }
        ]
      })
    };
    (axios.create as jest.Mock).mockReturnValue(mockAxiosInstance);

    const registry = new PackageRegistry({
      sources: {
        githubIndex: {
          url: 'https://example.com/index.json'
        }
      }
    });

    const pkg = await registry.getPackage('pkg1');
    expect(pkg.name).toBe('pkg1');
    expect(pkg.version).toBe('1.0.0');
  });

  it('should throw error if package not found', async () => {
    // Mock GitHub Index source response with no matching package
    const mockAxiosInstance = {
      get: jest.fn().mockResolvedValueOnce({
        data: [
          {
            name: 'pkg1',
            version: '1.0.0',
            description: 'Package 1',
            author: 'author1',
            mcp: { command: 'node' }
          }
        ]
      })
    };
    (axios.create as jest.Mock).mockReturnValue(mockAxiosInstance);

    const registry = new PackageRegistry({
      sources: {
        githubIndex: {
          url: 'https://example.com/index.json'
        }
      }
    });

    await expect(registry.getPackage('nonexistent')).rejects.toThrow('Package not found: nonexistent');
  });
});

describe('GitHubIndexSource', () => {
  beforeEach(() => {
    // Clear all mocks before each test
    jest.clearAllMocks();
  });

  it('should fetch and cache packages', async () => {
    const packages: MCPPackage[] = [
      {
        name: 'pkg1',
        version: '1.0.0',
        description: 'Package 1',
        author: 'author1',
        mcp: { command: 'node' }
      }
    ];
    
    const mockAxiosInstance = {
      get: jest.fn()
        .mockResolvedValueOnce({ data: packages })
        .mockResolvedValueOnce({ data: packages }) // For the second call after cache expiration
    };
    (axios.create as jest.Mock).mockReturnValue(mockAxiosInstance);

    const source = new GitHubIndexSource({
      url: 'https://example.com/index.json',
      cacheTtl: 1000 // 1 second for testing
    });

    // First call should fetch from network
    const results1 = await source.search('pkg1');
    expect(results1).toHaveLength(1);
    expect(mockAxiosInstance.get).toHaveBeenCalledTimes(1);
    expect(mockAxiosInstance.get).toHaveBeenCalledWith('https://example.com/index.json');
    
    // Second call should use cache
    const results2 = await source.search('pkg1');
    expect(results2).toHaveLength(1);
    expect(mockAxiosInstance.get).toHaveBeenCalledTimes(1); // Still only called once
    
    // Wait for cache to expire
    await new Promise(resolve => setTimeout(resolve, 1100));
    
    // Third call should fetch from network again
    const results3 = await source.search('pkg1');
    expect(results3).toHaveLength(1);
    expect(mockAxiosInstance.get).toHaveBeenCalledTimes(2); // Called again
    expect(mockAxiosInstance.get).toHaveBeenCalledWith('https://example.com/index.json');
  });
});

describe('LocalJsonSource', () => {
  let testDir: string;
  let jsonFilePath: string;
  
  beforeAll(() => {
    testDir = path.join(os.tmpdir(), `qwen-mcp-localjson-test-${Date.now()}`);
    fs.ensureDirSync(testDir);
    jsonFilePath = path.join(testDir, 'packages.json');
  });

  afterAll(() => {
    fs.removeSync(testDir);
  });

  it('should load and cache packages from local JSON', async () => {
    const packages: MCPPackage[] = [
      {
        name: 'local-pkg1',
        version: '1.0.0',
        description: 'Local Package 1',
        author: 'local-author',
        mcp: { command: 'node' }
      }
    ];
    
    await fs.writeJson(jsonFilePath, packages);

    const source = new LocalJsonSource({
      filePath: jsonFilePath,
      cacheTtl: 1000 // 1 second for testing
    });

    // First call should load from file
    const results1 = await source.search('local-pkg1');
    expect(results1).toHaveLength(1);
    
    // Second call should use cache
    const results2 = await source.search('local-pkg1');
    expect(results2).toHaveLength(1);
    
    // Wait for cache to expire
    await new Promise(resolve => setTimeout(resolve, 1100));
    
    // Third call should load from file again
    const results3 = await source.search('local-pkg1');
    expect(results3).toHaveLength(1);
  });
});

describe('InMemoryCache', () => {
  it('should store and retrieve values', () => {
    const cache = new InMemoryCache<string>();
    cache.set('key1', 'value1', 1000); // 1 second TTL
    
    expect(cache.get('key1')).toBe('value1');
    expect(cache.size()).toBe(1);
  });

  it('should return undefined for expired values', async () => {
    const cache = new InMemoryCache<string>();
    cache.set('key1', 'value1', 10); // 10ms TTL
    
    // Wait for expiration
    await new Promise(resolve => setTimeout(resolve, 20));
    
    expect(cache.get('key1')).toBeUndefined();
    expect(cache.size()).toBe(0); // Size should be 0 after accessing expired item
  });

  it('should allow deleting values', () => {
    const cache = new InMemoryCache<string>();
    cache.set('key1', 'value1', 1000);
    expect(cache.get('key1')).toBe('value1');
    
    cache.delete('key1');
    expect(cache.get('key1')).toBeUndefined();
    expect(cache.size()).toBe(0);
  });

  it('should clear all values', () => {
    const cache = new InMemoryCache<string>();
    cache.set('key1', 'value1', 1000);
    cache.set('key2', 'value2', 1000);
    expect(cache.size()).toBe(2);
    
    cache.clear();
    expect(cache.size()).toBe(0);
  });
});