#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { ListToolsRequestSchema, CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';

import { ConfigManager } from './config/manager.js';
import { PackageRegistry } from './registry/registry.js';
import { ToolRegistry, registerTools, ToolContext } from './tools/index.js';

class MCPManagerServer {
  private server: Server;
  private configManager: ConfigManager;
  private registry: PackageRegistry;
  private toolRegistry: ToolRegistry;
  private cachedToolList: { name: string; description: string; inputSchema: any }[] | null = null;

  constructor() {
    this.server = new Server(
      {
        name: 'qwen-mcp-manager',
        version: '0.1.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.configManager = new ConfigManager();
    this.registry = new PackageRegistry({
      // TODO: Load configuration from a file or environment variables
      sources: {
        // Example configuration
        // githubIndex: {
        //   url: 'https://raw.githubusercontent.com/user/repo/main/index.json'
        // },
        // localJson: {
        //   filePath: '/path/to/local/packages.json'
        // }
      }
    });
    this.toolRegistry = new ToolRegistry();
    registerTools(this.toolRegistry);
    
    this.setupHandlers();
  }

  private setupHandlers() {
    // 注册工具列表处理器
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      // Use cached tool list if available
      if (this.cachedToolList) {
        return {
          tools: this.cachedToolList,
        };
      }
      
      // Generate and cache the tool list
      const tools = this.toolRegistry.list().map(tool => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema
      }));
      
      this.cachedToolList = tools;
      
      return {
        tools,
      };
    });

    // 注册工具调用处理器
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      return await this.handleToolCall(request.params);
    });
  }

  private async handleToolCall(params: any) {
    // 根据工具名称分发到具体处理器
    const { name, arguments: args } = params;
    
    const tool = this.toolRegistry.get(name);
    if (!tool) {
      throw new Error(`Unknown tool: ${name}`);
    }
    
    // Prepare the tool context
    const context: ToolContext = {
      configManager: this.configManager,
      registry: this.registry
    };
    
    // Call the tool handler
    return await tool.handler(args, context);
  }

  async start() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
  }
}

// CLI entry: if arguments include `apply`, run config merge instead of starting server
async function runCliOrServer() {
  const argv = process.argv.slice(2);

  const printHelp = () => {
    const lines = [
      'Qwen MCP Manager',
      '',
      'Usage:',
      '  qwen-mcp-manager                  Start MCP server (stdio)',
      '  qwen-mcp-manager apply --file <path-to-json>',
      '                                   Merge mcpServers into ~/.qwen/settings.json',
      '  qwen-mcp-manager --help           Show this help',
      '',
      'Examples:',
      '  npx -y qwen-mcp-manager',
      '  npx -y qwen-mcp-manager apply --file ./mcp1.json',
      '',
      'JSON format example:',
      '  {',
      '    "mcpServers": {',
      '      "playwright": {',
      '        "command": "npx",',
      '        "args": ["@playwright/mcp@latest"]',
      '      }',
      '    }',
      '  }'
    ];
    console.log(lines.join('\n'));
  };

  if (argv[0] === '-h' || argv[0] === '--help' || argv[0] === 'help') {
    printHelp();
    process.exit(0);
  }

  if (argv[0] === 'apply') {
    const fileIdx = argv.findIndex(a => a === '--file');
    if (fileIdx === -1 || !argv[fileIdx + 1]) {
      console.error('Usage: qwen-mcp-manager apply --file <path-to-json>');
      process.exit(2);
    }
    const filePath = argv[fileIdx + 1];
    try {
      const fs = await import('fs/promises');
      const raw = await fs.readFile(filePath, 'utf-8');
      const json = JSON.parse(raw);
      const manager = new ConfigManager();
      const current = await manager.readQwenConfig();
      const servers = json?.mcpServers || {};
      for (const [name, cfg] of Object.entries(servers)) {
        await manager.mergeMcpServer(name, cfg as any);
      }
      console.log(`Applied ${Object.keys(servers).length} server(s) from ${filePath}`);
      process.exit(0);
    } catch (err: any) {
      console.error('Failed to apply config:', err?.message || err);
      process.exit(1);
    }
    return;
  }

  if (argv.length === 0) {
    // Default: start MCP server via stdio
    const server = new MCPManagerServer();
    await server.start();
    return;
  }

  // Unknown subcommand → help
  printHelp();
  process.exit(2);
}

// 启动
if (require.main === module) {
  runCliOrServer().catch(err => {
    console.error(err);
    process.exit(1);
  });
}

export { MCPManagerServer };