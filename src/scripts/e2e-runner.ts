#!/usr/bin/env node

// scripts/e2e-runner.ts

/**
 * This script is a simple runner for the E2E tests.
 * It sets up the test environment and runs the Jest tests.
 */

import * as cp from 'child_process';
import * as path from 'path';

async function runE2ETests() {
  console.log('Starting E2E tests...');

  // Define the command to run the E2E tests
  const testCommand = 'npm test -- --testPathPatterns=e2e';

  // Run the command
  const child = cp.spawn(testCommand, {
    shell: true,
    stdio: 'inherit',
    cwd: path.join(__dirname, '..', '..')
  });

  // Wait for the process to finish
  child.on('close', (code) => {
    if (code === 0) {
      console.log('E2E tests passed!');
    } else {
      console.error(`E2E tests failed with exit code ${code}`);
      process.exit(code || 1);
    }
  });

  // Handle errors
  child.on('error', (error) => {
    console.error('Failed to start E2E tests:', error);
    process.exit(1);
  });
}

// Run the tests
runE2ETests().catch((error) => {
  console.error('Error running E2E tests:', error);
  process.exit(1);
});