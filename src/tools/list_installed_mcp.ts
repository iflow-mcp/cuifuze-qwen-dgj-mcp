import { ToolHandler, ToolContext } from './index.js';
import { PackageRegistry } from '../registry/interface.js';
import { ConfigManager } from '../config/interface.js';

export const listInstalledMcp: ToolHandler = {
  name: 'list_installed_mcp',
  description: '列出当前已安装的 MCP Server',
  inputSchema: {}, // This will be loaded from the JSON schema file
  handler: async (args: any, context: ToolContext) => {
    const { configManager } = context;

    try {
      const config = await configManager.readQwenConfig();
      const servers = config.mcpServers || {};

      const serverNames = Object.keys(servers);
      
      if (serverNames.length === 0) {
        return {
          content: [
            {
              type: 'text',
              text: '当前没有安装任何 MCP Server。'
            }
          ]
        };
      }

      const serverList = serverNames.map((name: string, index: number) => 
        `${index + 1}) ${name}`
      ).join('\n');

      return {
        content: [
          {
            type: 'text',
            text: `已安装的 MCP Server:\n${serverList}`
          }
        ]
      };
    } catch (error: any) {
      return {
        content: [
          {
            type: 'text',
            text: `列出已安装的 MCP Server 失败: ${error.message}`
          }
        ]
      };
    }
  }
};