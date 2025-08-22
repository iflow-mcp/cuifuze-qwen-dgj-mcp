# Qwen MCP Manager 运维与升级指南

本文档面向系统管理员和需要部署、维护 Qwen MCP Manager 的用户。

## 📦 版本控制与发布

Qwen MCP Manager 遵循 [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html) 规范。

版本号格式为 `MAJOR.MINOR.PATCH`：

*   `MAJOR`: 不兼容的 API 修改
*   `MINOR`: 向下兼容的功能性新增
*   `PATCH`: 向下兼容的问题修正

### 发布渠道

*   **GitHub Releases**: 稳定版本将通过 GitHub Releases 发布，包含预编译的二进制文件和源码压缩包。
*   **NPM**: (未来计划) 可能会发布到 NPM 仓库，方便通过 `npm install` 安装。

### 版本标签

*   `latest`: 指向最新的稳定版本。
*   `beta`: (如有) 指向最新的 Beta 测试版本。
*   `vX.Y.Z`: 指向具体的版本号。

## 🚀 部署

### 系统要求

*   **操作系统**: Windows 10+, macOS 10.15+, Ubuntu 20.04+ (理论上支持所有 Node.js 支持的平台)
*   **Node.js**: >= 18.x (推荐 LTS 版本)
*   **磁盘空间**: 至少 100MB 可用空间用于安装和缓存

### 安装方式

#### 1. 二进制文件 (推荐)

*   从 [GitHub Releases](https://github.com/<your-repo>/releases) 下载适用于您操作系统的预编译二进制文件。
*   解压到目标目录。
*   确保 `node` 命令在系统 PATH 中可用。
*   将 `qwen-mcp-manager` 的可执行文件路径添加到 qwen-code 的 MCP 服务器配置中。

#### 2. 源码安装

```bash
git clone <repository-url>
cd qwen-mcp-manager
npm install
npm run build
```

然后将 `dist/index.js` 的路径添加到 qwen-code 的 MCP 服务器配置中。

## 🔄 升级

### 平滑升级

对于 `MINOR` 和 `PATCH` 版本升级，通常是安全的平滑升级。

1.  停止正在运行的旧版本 Qwen MCP Manager 实例 (如果有的话)。
2.  下载并替换新的二进制文件或重新构建源码。
3.  重启 qwen-code 或重新加载 MCP 服务器。

### 主版本升级

对于 `MAJOR` 版本升级，可能存在不兼容的更改，请务必仔细阅读 [CHANGELOG.md](../CHANGELOG.md) 和发布说明。

1.  备份重要的配置文件 (例如 qwen-code 的 `settings.json`)。
2.  按照“安装方式”中的步骤安装新版本。
3.  检查是否有配置项变更或废弃，并相应调整。
4.  重启 qwen-code 或重新加载 MCP 服务器。

## ⚙️ 配置

Qwen MCP Manager 本身不使用独立的配置文件。它的所有配置都来源于 qwen-code 的 `settings.json` 文件，特别是 `mcpServers` 部分。

如果您需要为 Qwen MCP Manager 添加自定义数据源 (例如本地 JSON 文件或特定的 GitHub Index URL)，您需要修改 qwen-code 的 `settings.json` 文件，为 Qwen MCP Manager 本身添加配置。

例如：
```json
{
  "mcpServers": {
    "qwen-mcp-manager": {
      "command": "node",
      "args": ["path/to/qwen-mcp-manager/dist/index.js"],
      "env": {
        "QWEN_MCP_REGISTRY_LOCAL_JSON_PATH": "/path/to/my/packages.json",
        "QWEN_MCP_REGISTRY_GITHUB_INDEX_URL": "https://raw.githubusercontent.com/my-org/my-mcp-index/main/index.json"
      }
    }
  }
}
```

请注意，这种高级配置方式目前尚未完全实现，需要在未来版本中完善。

## 🗃️ 日志与监控

Qwen MCP Manager 会将关键事件写入审计日志。

### 审计日志

*   **位置**: `$HOME/.qwen/mcp-manager/audit.log`
*   **格式**: JSON Lines (每行一个 JSON 对象)
*   **内容**: 记录安装、卸载、更新等操作的成功、失败和回滚事件。

### 错误日志

*   **位置**: 通常输出到 qwen-code 的日志中，或标准错误流。
*   **内容**: 记录运行时错误、异常和警告信息。

## 🔒 安全

### 权限

确保 Qwen MCP Manager 的可执行文件和配置文件具有适当的文件系统权限，防止未经授权的访问和修改。

### 数据源安全

当从网络数据源 (如 GitHub) 拉取包信息时，请注意：

*   仅信任官方或经过验证的包索引。
*   (未来) 考虑支持包签名验证。

## 🧹 维护

### 清理缓存

Qwen MCP Manager 会在本地缓存从远程数据源获取的包信息。

*   **位置**: `$HOME/.qwen/mcp-manager/cache/`
*   **手动清理**: 可以直接删除此目录下的文件来清除缓存。
*   **自动清理**: 缓存文件会根据 TTL (Time-To-Live) 自动过期。默认 TTL 为 10 分钟。

### 备份与恢复

Qwen MCP Manager 在修改 qwen-code 的 `settings.json` 文件之前会自动创建备份。

*   **备份位置**: `settings.json` 同目录下的 `settings.json.bak-*` 文件。
*   **恢复**: 如果 `settings.json` 文件损坏，可以手动将最新的备份文件重命名为 `settings.json` 来恢复。

Qwen MCP Manager 本身没有需要单独备份的状态数据。