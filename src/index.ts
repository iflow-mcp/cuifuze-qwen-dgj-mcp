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

// 启动服务器
if (require.main === module) {
  const server = new MCPManagerServer();
  server.start().catch(console.error);
}

export { MCPManagerServer };