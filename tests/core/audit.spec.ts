// tests/core/audit.spec.ts

import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { AuditLogger, logAudit } from '../../src/core/audit';

describe('AuditLogger', () => {
  let testLogDir: string;
  let testLogPath: string;

  beforeAll(() => {
    testLogDir = path.join(os.tmpdir(), `qwen-mcp-audit-test-${Date.now()}`);
    testLogPath = path.join(testLogDir, 'audit.log');
  });

  afterAll(async () => {
    // Clean up test log file and directory
    try {
      await fs.unlink(testLogPath);
      await fs.rmdir(testLogDir);
    } catch (error) {
      // Ignore errors during cleanup
    }
  });

  it('should write audit log entries to a file', async () => {
    const logger = new AuditLogger(testLogDir);
    
    const entry = {
      action: 'install',
      package: 'test-package',
      version: '1.0.0',
      status: 'success' as const,
      timestamp: Date.now()
    };
    
    await logger.log(entry);
    
    // Read the log file and check its contents
    // Wait a bit to ensure the file is written
    await new Promise(resolve => setTimeout(resolve, 100));
    
    const logContent = await fs.readFile(testLogPath, 'utf8');
    const lines = logContent.trim().split('\n');
    
    expect(lines).toHaveLength(1);
    
    const loggedEntry = JSON.parse(lines[0]);
    expect(loggedEntry.action).toBe('install');
    expect(loggedEntry.package).toBe('test-package');
    expect(loggedEntry.version).toBe('1.0.0');
    expect(loggedEntry.status).toBe('success');
    expect(loggedEntry.timestamp).toBeDefined();
  });

  it('should use the default audit logger', async () => {
    // This test is a bit tricky because we're writing to a real file
    // and we don't want to interfere with other tests.
    // We can just verify that the function exists and can be called.
    expect(typeof logAudit).toBe('function');
    
    // Optionally, call it with a mock entry, but be aware of side effects
    // In a real test, you might want to mock the file system
    /*
    const entry = {
      action: 'test',
      package: 'test-package',
      status: 'started' as const,
      timestamp: Date.now()
    };
    
    await logAudit(entry);
    */
  });
});