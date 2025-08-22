import { ToolHandler, ToolContext } from './index.js';
import { PackageRegistry } from '../registry/interface.js';
import { ConfigManager } from '../config/interface.js';

export const searchMcpPackages: ToolHandler = {
  name: 'search_mcp_packages',
  description: '按关键词搜索可用的 MCP 包',
  inputSchema: {}, // This will be loaded from the JSON schema file
  handler: async (args: any, context: ToolContext) => {
    const { query, limit, source } = args;
    const { registry } = context;

    // For now, we ignore the 'source' parameter and search all sources
    const packages = await registry.search(query, { limit });

    // Format the results as a text string
    if (packages.length === 0) {
      return {
        content: [
          {
            type: 'text',
            text: `未找到与 \"${query}\" 相关的 MCP 包。`
          }
        ]
      };
    }

    const packageList = packages.map((pkg: any, index: number) => 
      `${index + 1}) ${pkg.name}@${pkg.version} - ${pkg.description}`
    ).join('\\n');

    return {
      content: [
        {
          type: 'text',
          text: `找到 ${packages.length} 个包:\\n${packageList}`
        }
      ]
    };
  }
};