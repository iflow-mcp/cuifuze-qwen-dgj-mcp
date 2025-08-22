import { ToolHandler, ToolContext } from './index.js';
import { PackageRegistry } from '../registry/interface.js';
import { ConfigManager } from '../config/interface.js';
import { MCPPackage } from '../types/index.js';
// Import environment check functions
import { checkNodeVersion, checkPackageManager, which, checkEnvVars } from '../env/checks';
import { formatReport } from '../env/report';
// Import rollback mechanism
import { RollbackManager, RollbackError } from '../core/rollback';
// Import audit logging
import { logAudit } from '../core/audit';

export const installMcpPackage: ToolHandler = {
  name: 'install_mcp_package',
  description: '安装指定 MCP 包，并写入 qwen settings.json',
  inputSchema: {}, // This will be loaded from the JSON schema file
  handler: async (args: any, context: ToolContext) => {
    const { name, version, config } = args;
    const { registry, configManager } = context;
    
    // Log the start of the installation
    await logAudit({
      timestamp: Date.now(),
      action: 'install',
      package: name,
      version: version,
      status: 'started'
    });
    
    // Create a rollback manager for this operation
    const rollbackManager = new RollbackManager();

    try {
      // 1. 获取包详情
      const pkg: MCPPackage = await registry.getPackage(name, version);
      
      // 2. validatePackage (简化)
      if (!registry.validatePackage(pkg)) {
        await logAudit({
          timestamp: Date.now(),
          action: 'install',
          package: name,
          version: version,
          status: 'failed',
          errorCode: 'VALIDATION_FAILED',
          errorMessage: `Package validation failed for ${name}`
        });
        
        return {
          content: [
            {
              type: 'text',
              text: `包验证失败: ${name}`
            }
          ]
        };
      }

      // 3. 环境检测 (新增)
      console.log(`Performing environment checks for ${name}...`);
      const envCheckResults = [];
      
      // Check Node.js version (assuming a minimum version, e.g., 18.0.0)
      // In a real implementation, this might come from the package metadata
      const nodeCheck = await checkNodeVersion('18.0.0');
      envCheckResults.push(nodeCheck);
      
      // Check package manager
      const pmCheck = await checkPackageManager();
      envCheckResults.push(pmCheck);
      
      // Check required executables when stdio shape
      const m: any = pkg.mcp as any;
      if (m && 'command' in m) {
        const commandCheck = await which(m.command);
        envCheckResults.push(commandCheck);
      }
      
      // Check required environment variables from mcp.env
      if (m && 'env' in m && m.env) {
        const envKeys = Object.keys(m.env);
        if (envKeys.length > 0) {
          const envCheck = checkEnvVars(envKeys);
          envCheckResults.push(envCheck);
        }
      }
      
      // Format and print the report
      const report = formatReport(envCheckResults);
      console.log(report);
      
      // Check for blocking issues
      const blockingIssues = envCheckResults.filter(r => r.severity === 'blocking' && !r.passed);
      if (blockingIssues.length > 0) {
        // If there are blocking issues, stop the installation
        await logAudit({
          timestamp: Date.now(),
          action: 'install',
          package: name,
          version: version,
          status: 'failed',
          errorCode: 'ENV_CHECK_BLOCKING',
          errorMessage: `Environment checks failed with blocking issues: ${blockingIssues.map(i => i.name).join(', ')}`
        });
        
        return {
          content: [
            {
              type: 'text',
              text: `安装终止: 存在阻塞性环境问题。
${report}`
            }
          ]
        };
      }
      
      // 4. preInstall 脚本 (简化)
      // TODO: Implement preInstall script execution in V5
      // For now, we assume preInstall is successful
      
      // 5. 写入 settings.json
      // 在写入之前，先备份当前配置
      const backupPath = await configManager.backupConfig();
      console.log(`Configuration backed up to: ${backupPath}`);
      
      // Add a rollback action to restore the backup if something goes wrong later
      if (backupPath) {
        rollbackManager.addRollbackAction(async () => {
          console.log(`Rolling back to backup: ${backupPath}`);
          await configManager.restoreConfig(backupPath);
        });
      }
      
      // 准备新的 MCP Server 配置
      const mcpServerConfig: any = ('httpUrl' in m)
        ? { httpUrl: m.httpUrl, headers: m.headers }
        : {
            command: m.command,
            args: m.args,
            env: { ...m.env, ...config?.env },
            cwd: config?.cwd || m.cwd
          };
      
      // 写入新的配置
      // 使用 ConfigManager 的 mergeMcpServer 方法来合并配置
      await configManager.mergeMcpServer(name, mcpServerConfig);
      console.log(`Configuration updated for package: ${name}`);
      
      // 6. postInstall 脚本 (简化)
      // TODO: Implement postInstall script execution
      // For now, we simulate a postInstall script that might fail
      // let postInstallSuccess = true; // Simulate success
      let postInstallSuccess = Math.random() > 0.5; // Simulate random success/failure for testing rollback
      
      if (!postInstallSuccess) {
        throw new Error('Post-install script failed');
      }
      
      // If we reach here, the installation was successful
      await logAudit({
        timestamp: Date.now(),
        action: 'install',
        package: name,
        version: pkg.version,
        status: 'success',
        backupPath: backupPath
      });
      
      // For now, just return a success message
      // In a real implementation, this would involve actual file I/O and error handling
      return {
        content: [
          {
            type: 'text',
            text: `环境检查完成。成功安装包: ${name}@${pkg.version}
${report}`
          }
        ]
      };
    } catch (error: any) {
      // Log the failure
      await logAudit({
        timestamp: Date.now(),
        action: 'install',
        package: name,
        version: version,
        status: 'failed',
        errorCode: 'INSTALL_FAILED',
        errorMessage: error.message,
        // backupPath will be added if we have one
      });
      
      // If any error occurs, attempt rollback
      if (error instanceof RollbackError) {
        // If it's already a RollbackError, it means rollback was attempted
        // We can just re-throw it or handle it differently
        console.error('Rollback was attempted but failed:', error.message);
        console.error('Original error:', error.originalError);
        // In a real implementation, you might want to log this to an audit log
        return {
          content: [
            {
              type: 'text',
              text: `安装包失败 (回滚已尝试): ${error.message}
原始错误: ${error.originalError.message}`
            }
          ]
        };
      } else {
        // For other errors, attempt rollback
        console.error('Installation failed, attempting rollback:', error.message);
        try {
          await rollbackManager.rollback(error);
          // This line should never be reached because rollback() always throws
        } catch (rollbackError: any) {
          // This catch block handles the RollbackError thrown by rollbackManager.rollback()
          // The RollbackError contains the original error
          console.error('Rollback completed (or attempted) after error:', rollbackError.message);
          // Log the rollback attempt
          await logAudit({
            timestamp: Date.now(),
            action: 'install',
            package: name,
            version: version,
            status: 'rollback',
            errorCode: 'ROLLBACK_ATTEMPTED',
            errorMessage: rollbackError.originalError.message
          });
          
          return {
            content: [
              {
                type: 'text',
                text: `安装包失败 (已回滚): ${rollbackError.originalError.message}`
              }
            ]
          };
        }
      }
    }
  }
};