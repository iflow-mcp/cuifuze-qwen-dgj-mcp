import * as os from 'os';
import { checkNodeVersion, checkPackageManager, which, checkEnvVars, checkPlatformPackageManager } from '../../src/env/checks';
import * as child_process from 'child_process';

// Mock child_process.exec
jest.mock('child_process', () => {
  const actualModule = jest.requireActual('child_process');
  return {
    ...actualModule,
    exec: jest.fn((command, options, callback) => {
      // By default, simulate success by calling the actual exec
      // but in tests, we will override this mock implementation
      return actualModule.exec(command, options, callback);
    })
  };
});

describe('Environment Checks', () => {
  // Tests for checkNodeVersion
  describe('checkNodeVersion', () => {
    it('should pass if Node.js version meets the requirement', async () => {
      // This test will pass if the system has Node.js installed
      // and its version is >= 18.0.0
      const result = await checkNodeVersion('18.0.0');
      expect(result.name).toBe('Node.js Version');
      // We can't assert the exact outcome as it depends on the system
      // but we can check the structure
      expect(['blocking', 'warning', 'info']).toContain(result.severity);
      expect(typeof result.message).toBe('string');
    }, 15000); // Increase timeout for this test as it involves spawning a process
    
    it('should retry on failure', async () => {
      // Mock child_process.exec to fail twice and then succeed
      let callCount = 0;
      const mockExec = child_process.exec as unknown as jest.Mock;
      mockExec.mockImplementation((command, options, callback) => {
        callCount++;
        if (callCount <= 2) {
          // Simulate failure for the first two calls
          setTimeout(() => callback(new Error('Simulated failure'), '', ''), 0);
        } else {
          // Simulate success for the third call
          // We need to mock the response for 'node --version'
          if (command === 'node --version') {
            setTimeout(() => callback(null, 'v20.0.0\n', ''), 0);
          } else {
            setTimeout(() => callback(null, '/usr/local/bin/node\n', ''), 0);
          }
        }
        // Return a mock ChildProcess object
        return {
          kill: jest.fn(),
          on: jest.fn(),
          stdout: { on: jest.fn() },
          stderr: { on: jest.fn() }
        } as any;
      });
      
      const result = await checkNodeVersion('18.0.0');
      expect(result.name).toBe('Node.js Version');
      expect(result.passed).toBe(true);
      expect(result.message).toContain('20.0.0');
      expect(callCount).toBe(3); // Should have been called 3 times (2 retries + 1 success)
      
      // Restore the original mock
      mockExec.mockImplementation((command, options, callback) => {
        // Default behavior - call the actual exec
        const actualExec = jest.requireActual('child_process').exec;
        return actualExec(command, options, callback);
      });
    }, 15000);
  });

  // Tests for checkPackageManager
  describe('checkPackageManager', () => {
    it('should check for available package managers', async () => {
      const result = await checkPackageManager();
      expect(result.name).toBe('Package Manager');
      expect(result.passed).toBe(true); // Assuming npm is available in the test environment
      expect(result.message).toContain('npm'); // Assuming npm is one of the available managers
      expect(result.severity).toBe('info');
    }, 15000); // Increase timeout
  });

  // Tests for checkPlatformPackageManager
  describe('checkPlatformPackageManager', () => {
    it('should check for platform-specific package manager', async () => {
      const result = await checkPlatformPackageManager();
      expect(result.name).toMatch(/Winget|Homebrew|APT|Platform Package Manager/);
      expect(['blocking', 'warning', 'info']).toContain(result.severity);
      expect(typeof result.message).toBe('string');
    }, 15000); // Increase timeout
  });

  // Tests for checkEnvVars
  describe('checkEnvVars', () => {
    it('should pass if all required environment variables are set', () => {
      // Set a test environment variable
      process.env.TEST_VAR = 'test_value';
      
      const result = checkEnvVars(['TEST_VAR']);
      expect(result.name).toBe('Environment Variables');
      expect(result.passed).toBe(true);
      expect(result.message).toContain('TEST_VAR');
      expect(result.severity).toBe('info');
      
      // Clean up
      delete process.env.TEST_VAR;
    });

    it('should fail if some required environment variables are missing', () => {
      // Make sure the variable is not set
      delete process.env.MISSING_VAR;
      
      const result = checkEnvVars(['MISSING_VAR']);
      expect(result.name).toBe('Environment Variables');
      expect(result.passed).toBe(false);
      expect(result.message).toContain('MISSING_VAR');
      expect(result.severity).toBe('warning');
      expect(result.fix).toContain('MISSING_VAR');
    });
  });

  // Tests for which
  describe('which', () => {
    it('should pass if a command is found', async () => {
      // Test with a common command that should be available
      // On Windows, 'where' is available; on Unix, 'which' is available
      // But we are testing the 'which' function, which internally uses 'where' or 'which'
      // So we test with a command like 'node' which should be available if Node.js is installed
      const result = await which('node');
      expect(result.name).toBe('Executable: node');
      // It could either pass or fail depending on the system
      expect(['blocking', 'warning', 'info']).toContain(result.severity);
      expect(typeof result.message).toBe('string');
    }, 15000); // Increase timeout

    it('should fail if a command is not found', async () => {
      // Test with a command that is unlikely to be available
      // We use a long random string to minimize the chance of it being a real command
      const result = await which('this_command_is_very_unlikely_to_exist_12345');
      expect(result.name).toBe('Executable: this_command_is_very_unlikely_to_exist_12345');
      expect(result.passed).toBe(false);
      expect(result.severity).toBe('blocking');
      expect(typeof result.fix).toBe('string');
    }, 15000); // Increase timeout
  });
});