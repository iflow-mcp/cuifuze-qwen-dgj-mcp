# Qwen MCP Manager 用户指南

欢迎使用 Qwen MCP Manager！这是一个强大的 MCP (Model Context Protocol) 包管理器，旨在帮助您轻松发现、安装、管理和配置各种 MCP 服务器，从而扩展 qwen-code 的功能。

## 🚀 快速开始

### 安装

目前，Qwen MCP Manager 作为一个独立的 MCP 服务器运行。您可以通过以下方式获取并运行它：

1.  **下载预编译二进制文件** (即将推出)
2.  **从源码构建**:
    ```bash
    git clone <repository-url>
    cd qwen-mcp-manager
    npm install
    npm run build
    ```

### 在 qwen-code 中启用

1.  打开 qwen-code。
2.  进入设置 (Settings)。
3.  导航到 \"MCP Servers\" 部分。
4.  添加一个新的 MCP 服务器，指向 Qwen MCP Manager 的可执行文件或脚本。
    *   **Windows**: `path\\to\\qwen-mcp-manager\\dist\\index.js` (需要 Node.js)
    *   **macOS/Linux**: `path/to/qwen-mcp-manager/dist/index.js` (需要 Node.js)
5.  重启 qwen-code 或重新加载 MCP 服务器。

## 🔍 搜索和发现 MCP 包

使用 `search_mcp_packages` 工具来查找可用的 MCP 包。

**示例**:
在 qwen-code 的聊天界面中输入：
```
帮我找一个可以搜索 GitHub 的 MCP 包。
```
然后调用 `search_mcp_packages` 工具，参数为 `{ \"query\": \"github search\" }`。

## 📦 安装 MCP 包

使用 `install_mcp_package` 工具来安装一个 MCP 包。

**示例**:
在 qwen-code 的聊天界面中输入：
```
我想安装一个 GitHub 搜索的 MCP 包。
```
然后调用 `install_mcp_package` 工具，参数为 `{ \"name\": \"mcp-github-search\" }`。

安装过程会：
1.  从注册中心获取包的最新信息。
2.  检查本地环境（Node.js 版本、命令可用性等）。
3.  将 MCP 服务器的配置写入 qwen-code 的 `settings.json` 文件。
4.  (未来) 执行安装脚本（如 `preInstall` 和 `postInstall`）。

安装完成后，该 MCP 服务器将可供 qwen-code 使用。

## 🗑️ 卸载 MCP 包

使用 `uninstall_mcp_package` 工具来卸载一个已安装的 MCP 包。

**示例**:
在 qwen-code 的聊天界面中输入：
```
我不想再用 GitHub 搜索功能了，请卸载它。
```
然后调用 `uninstall_mcp_package` 工具，参数为 `{ \"name\": \"mcp-github-search\" }`。

卸载过程会：
1.  (未来) 执行卸载脚本（如 `uninstall`）。
2.  从 qwen-code 的 `settings.json` 文件中移除该 MCP 服务器的配置。

## 📋 查看已安装的包

使用 `list_installed_mcp` 工具来列出当前已安装的所有 MCP 服务器。

**示例**:
在 qwen-code 的聊天界面中输入：
```
我安装了哪些 MCP 包？
```
然后调用 `list_installed_mcp` 工具，无需参数。

## ℹ️ 查看包详情

使用 `get_mcp_package` 工具来获取特定 MCP 包的详细信息。

**示例**:
在 qwen-code 的聊天界面中输入：
```
告诉我关于 mcp-github-search 包的更多信息。
```
然后调用 `get_mcp_package` 工具，参数为 `{ \"name\": \"mcp-github-search\" }`。

## 🩺 健康检查

使用 `health_check_mcp` 工具来检查已安装 MCP 服务器的健康状况。

**示例**:
在 qwen-code 的聊天界面中输入：
```
检查一下我的 MCP 服务器是否都在正常工作。
```
然后调用 `health_check_mcp` 工具，参数为 `{ \"name\": \"mcp-github-search\" }`。

此工具会尝试通过 `--help` 或其他方式快速检查服务器是否可访问。

## ⚙️ 高级配置

### 自定义环境变量和参数

在安装或配置 MCP 服务器时，您可以传递自定义的环境变量和命令行参数。

例如，使用 `install_mcp_package` 工具时：
```json
{
  \"name\": \"mcp-example\",
  \"config\": {
    \"env\": {
      \"CUSTOM_API_KEY\": \"your-api-key\"
    },
    \"args\": [\"--verbose\"],
    \"cwd\": \"/path/to/working/directory\"
  }
}
```

这些配置将与包自带的配置合并，并写入 `settings.json`。

### 管理配置源

Qwen MCP Manager 可以从多个数据源获取包信息。目前支持：
*   **本地 JSON 文件**: 通过配置文件指定一个本地的 `index.json` 文件路径。
*   **GitHub Index JSON**: 通过配置文件指定一个托管在 GitHub 上的 `index.json` 文件的 URL (例如 raw.githubusercontent.com)。

未来将支持更多数据源。

## ❓ 常见问题 (FAQ)

**Q: 安装包时报错 \"Node.js 版本不满足要求\" 怎么办？**
A: 请确保您已安装 Node.js 18 或更高版本。您可以从 https://nodejs.org/ 下载并安装。

**Q: 安装包时报错 \"缺少必需的环境变量\" 怎么办？**
A: 某些 MCP 包需要特定的环境变量才能运行（例如 API 密钥）。安装工具会提示您缺少哪些变量。您需要手动设置这些变量，Qwen MCP Manager 不会自动为您设置它们的值，以保护您的敏感信息。

**Q: 我想添加自己的私有 MCP 包，怎么做？**
A: 您可以创建一个本地的 `index.json` 文件，其中包含您的私有包信息，并在 Qwen MCP Manager 的配置中将其指定为一个数据源。

**Q: 卸载包后，它的配置还在吗？**
A: 不，`uninstall_mcp_package` 工具会从 qwen-code 的 `settings.json` 中完全移除该包的配置。如果您将来重新安装，需要重新配置。

---