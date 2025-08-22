# Qwen MCP Manager 开发者指南

本文档面向希望为 Qwen MCP Manager 贡献代码、添加新功能或理解其内部工作原理的开发者。

## 🏗️ 项目结构

```
qwen-mcp-manager/
├── src/                     # 源代码目录
│   ├── config/              # 配置管理模块
│   │   ├── interface.ts     # ConfigManager 接口定义
│   │   ├── manager.ts       # ConfigManager 实现 (读写、备份、恢复、验证)
│   │   ├── validator.ts      # JSON Schema 验证器
│   │   └── schema.json      # settings.json 的 JSON Schema
│   ├── core/                # 核心公共模块
│   │   ├── rollback.ts      # 安装/卸载回滚机制
│   │   ├── audit.ts         # 审计日志
│   │   └── error-codes.ts   # 标准化错误码
│   ├── env/                 # 环境检测模块
│   │   ├── checks.ts        # 各种环境检查函数 (Node.js, 包管理器, 命令, 环境变量)
│   │   ├── fix.ts           # (未来) 可选的自动修复动作
│   │   └── report.ts        # 环境检查报告格式化
│   ├── registry/             # 包注册中心模块
│   │   ├── interface.ts     # PackageRegistry 接口定义
│   │   ├── registry.ts       # PackageRegistry 实现 (聚合多源、去重、缓存)
│   │   ├── cache.ts         # 通用内存缓存
│   │   └── sources/         # 数据源实现
│   │       ├── github-index.ts  # GitHub Index JSON 数据源
│   │       ├── local-json.ts    # 本地 JSON 数据源
│   │       └── github-repo.ts   # (未来) GitHub Repo Convention 数据源
│   ├── tools/               # MCP 工具实现
│   │   ├── index.ts         # 工具注册器
│   │   ├── schemas/         # 工具输入参数的 JSON Schema
│   │   ├── *.ts             # 各个具体工具的实现 (search, get, install, uninstall, list, health)
│   ├── types/               # TypeScript 类型定义
│   │   └── index.ts
│   └── index.ts            # MCP Server 主入口
├── tests/                  # 测试文件目录
│   ├── config.spec.ts      # 配置管理模块测试
│   ├── core/               # 核心公共模块测试
│   ├── env/                # 环境检测模块测试
│   ├── registry/           # 包注册中心模块测试
│   ├── tools/              # MCP 工具实现测试
│   └── e2e/                # 端到端集成测试
├── docs/                   # 文档目录
│   ├── user-guide.md       # 用户指南
│   └── developer-guide.md   # 开发者指南 (本文档)
├── package.json            # 项目依赖和脚本
├── tsconfig.json           # TypeScript 配置
├── jest.config.js          # Jest 测试配置
└── README.md               # 项目简介和快速开始
```

## 🧪 本地开发与调试

### 环境准备

*   **Node.js**: >= 18.x
*   **npm**: 推荐使用最新的 npm 版本

### 克隆与安装

```bash
git clone <repository-url>
cd qwen-mcp-manager
npm install
```

### 构建

```bash
npm run build
```
编译后的代码将位于 `dist/` 目录。

### 开发模式

```bash
npm run dev
```
使用 `tsx` 监听源文件变化并实时重启，方便开发调试。

### 运行测试

```bash
# 运行所有单元测试
npm test

# 以监听模式运行测试 (文件变化时自动重跑)
npm run test:watch

# 生成测试覆盖率报告
npm run test:coverage

# 运行 E2E 测试
npm run test:e2e
```

### 代码风格与检查

```bash
# 使用 ESLint 检查代码风格
npm run lint

# 使用 Prettier 格式化代码
npm run format
```

## 🛠️ 添加新功能

### 添加新的 MCP 工具

1.  **创建工具实现**:
    *   在 `src/tools/` 目录下创建一个新的 `.ts` 文件，例如 `my_new_tool.ts`。
    *   实现 `ToolHandler` 接口，包括 `name`, `description`, `inputSchema`, 和 `handler`。
    *   `inputSchema` 应该是一个 JSON Schema 对象，定义工具接受的参数。
    *   `handler` 是异步函数，处理工具逻辑并返回结果。
    *   可以利用 `ToolContext` 中的 `configManager` 和 `registry` 进行操作。

2.  **创建输入参数 Schema**:
    *   在 `src/tools/schemas/` 目录下创建一个同名的 `.json` 文件，例如 `my_new_tool.json`。
    *   定义工具输入参数的 JSON Schema。

3.  **注册工具**:
    *   在 `src/tools/index.ts` 中导入你的新工具。
    *   修改 `registerTools` 函数，调用 `registry.register(yourNewTool)` 来注册它。

### 添加新的数据源

1.  **定义接口**:
    *   在 `src/registry/sources/` 目录下创建一个新的 `.ts` 文件，例如 `my-new-source.ts`。
    *   实现 `PackageRegistry` 接口。你只需要实现 `search`, `getPackage`, `getVersions`, 和 `validatePackage` 方法。
    *   你可以选择性地覆盖 `deduplicatePackages` 方法来自定义去重逻辑。

2.  **实现逻辑**:
    *   实现从你的数据源获取和解析 MCP 包元数据的逻辑。
    *   你可以参考 `GitHubIndexSource` 或 `LocalJsonSource` 的实现。

3.  **集成到主 Registry**:
    *   修改 `src/registry/registry.ts` 的构造函数，根据配置决定是否实例化并添加你的新数据源。

### 实现安装脚本 (未来工作)

MCP 包的 `mcp` 元数据中可以包含 `preInstall`, `postInstall`, 和 `uninstall` 脚本列表。

这些脚本的执行逻辑尚未完全实现，但预留了钩子。未来的实现思路：
*   在 `install_mcp_package` 工具中，在适当的时候调用这些脚本。
*   需要考虑安全性，例如沙箱执行、权限控制等。
*   需要实现脚本失败的处理和回滚。

## 📦 发布流程

(详见 `docs/ops.md`)

## 🧭 路线图 (Roadmap)

*   **短期**:
    *   完善安装脚本执行机制。
    *   增强 UI 交互，提供进度条和更友好的提示。
    *   支持更多种类的数据源。

*   **中期**:
    *   实现图形化前端 (Web UI) 用于包管理和配置。
    *   支持包签名和仓库白名单以增强安全性。
    *   自动发现本地已安装的 MCP 服务器并导入。

*   **长期**:
    *   与更多 MCP 客户端兼容 (Claude Desktop, Cline, Continue)。
    *   建立官方包仓库。