import * as child_process from 'child_process';
import * as os from 'os';
import * as semver from 'semver';
import { ExecException } from 'child_process'; // Import the type

// Define types for our checks
export interface CheckResult {
  name: string;
  passed: boolean;
  message: string;
  severity: 'blocking' | 'warning' | 'info';
  fix?: string; // Suggested fix command
}

// --- Node.js Checks ---

/**
 * Check if Node.js is installed and meets the version requirement
 * @param minVersion Minimum required Node.js version (e.g., '18.0.0')
 * @returns CheckResult
 */
export async function checkNodeVersion(minVersion: string): Promise<CheckResult> {
  try {
    // Execute 'node --version' to get the version
    const { stdout } = await execAsync('node --version', { retryCount: 2, retryDelay: 1000 });
    const version = stdout.trim().replace('v', ''); // Remove 'v' prefix
    
    if (semver.gte(version, minVersion)) {
      return {
        name: 'Node.js Version',
        passed: true,
        message: `Node.js version ${version} meets the requirement (>= ${minVersion})`,
        severity: 'info'
      };
    } else {
      return {
        name: 'Node.js Version',
        passed: false,
        message: `Node.js version ${version} is less than required ${minVersion}`,
        severity: 'blocking',
        fix: getNodeInstallFix()
      };
    }
  } catch (error) {
    return {
      name: 'Node.js Version',
      passed: false,
      message: `Node.js is not installed or not in PATH: ${error}`,
      severity: 'blocking',
      fix: getNodeInstallFix()
    };
  }
}

/**
 * Get a fix suggestion for Node.js installation based on the OS
 * @returns A string with installation instructions
 */
function getNodeInstallFix(): string {
  const platform = os.platform();
  switch (platform) {
    case 'win32':
      return 'Install Node.js using winget: winget install OpenJS.NodeJS';
    case 'darwin':
      return 'Install Node.js using brew: brew install node';
    case 'linux':
      return 'Install Node.js using your package manager, e.g., apt: sudo apt update && sudo apt install nodejs npm';
    default:
      return 'Please install Node.js from https://nodejs.org/';
  }
}

// --- Package Manager Checks ---

/**
 * Check which package managers are available
 * @returns CheckResult
 */
export async function checkPackageManager(): Promise<CheckResult> {
  const packageManagers = ['npm', 'pnpm', 'yarn'];
  const availableManagers: string[] = [];
  
  for (const pm of packageManagers) {
    try {
      await execAsync(`${pm} --version`, { retryCount: 2, retryDelay: 1000 });
      availableManagers.push(pm);
    } catch (error) {
      // Package manager not found, continue to the next one
    }
  }
  
  if (availableManagers.length > 0) {
    return {
      name: 'Package Manager',
      passed: true,
      message: `Available package managers: ${availableManagers.join(', ')}`,
      severity: 'info'
    };
  } else {
    return {
      name: 'Package Manager',
      passed: false,
      message: 'No package managers (npm, pnpm, yarn) found',
      severity: 'warning',
      fix: getPackageManagerFix()
    };
  }
}

/**
 * Get a fix suggestion for package manager installation based on the OS
 * @returns A string with installation instructions
 */
function getPackageManagerFix(): string {
  const platform = os.platform();
  switch (platform) {
    case 'win32':
      return 'Install npm (comes with Node.js) or pnpm: npm install -g pnpm';
    case 'darwin':
      return 'Install npm (comes with Node.js) or pnpm: npm install -g pnpm';
    case 'linux':
      return 'Install npm (comes with Node.js) or pnpm: npm install -g pnpm';
    default:
      return 'Please install a package manager like npm, pnpm, or yarn.';
  }
}

// --- Platform Command Checks (Optional) ---

/**
 * Check if a platform-specific package manager is available
 * @returns CheckResult
 */
export async function checkPlatformPackageManager(): Promise<CheckResult> {
  const platform = os.platform();
  let command: string | null = null;
  let name: string = 'Platform Package Manager';
  
  switch (platform) {
    case 'win32':
      command = 'winget --version';
      name = 'Winget';
      break;
    case 'darwin':
      command = 'brew --version';
      name = 'Homebrew';
      break;
    case 'linux':
      command = 'apt --version';
      name = 'APT';
      break;
    default:
      return {
        name,
        passed: true,
        message: 'No specific platform package manager check for this OS',
        severity: 'info'
      };
  }
  
  if (command) {
    try {
      await execAsync(command, { retryCount: 2, retryDelay: 1000 });
      return {
        name,
        passed: true,
        message: `${name} is available`,
        severity: 'info'
      };
    } catch (error) {
      return {
        name,
        passed: false,
        message: `${name} is not installed or not in PATH`,
        severity: 'info', // This is optional, so it's just info
        fix: getPlatformPackageManagerFix(platform)
      };
    }
  }
  
  return {
    name,
    passed: true,
    message: 'No specific platform package manager check for this OS',
    severity: 'info'
  };
}

/**
 * Get a fix suggestion for platform package manager installation
 * @param platform The OS platform
 * @returns A string with installation instructions
 */
function getPlatformPackageManagerFix(platform: string): string {
  switch (platform) {
    case 'win32':
      return 'Winget is included with Windows 10/11. If missing, update Windows or install from Microsoft Store.';
    case 'darwin':
      return 'Install Homebrew: /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"';
    case 'linux':
      return 'Install APT: It is usually pre-installed on Debian/Ubuntu. For other distros, use their respective package managers.';
    default:
      return 'Please install the recommended package manager for your OS.';
  }
}

// --- Environment Variable Checks ---

/**
 * Check if required environment variables are set
 * @param keys Array of environment variable keys to check
 * @returns CheckResult
 */
export function checkEnvVars(keys: string[]): CheckResult {
  const missing: string[] = [];
  const present: string[] = [];
  
  for (const key of keys) {
    if (process.env[key]) {
      present.push(key);
    } else {
      missing.push(key);
    }
  }
  
  if (missing.length === 0) {
    return {
      name: 'Environment Variables',
      passed: true,
      message: `All required environment variables are set: ${present.join(', ')}`,
      severity: 'info'
    };
  } else {
    return {
      name: 'Environment Variables',
      passed: false,
      message: `Missing environment variables: ${missing.join(', ')}`,
      severity: 'warning', // This is usually a warning, not blocking
      fix: `Please set the following environment variables: ${missing.join(', ')}`
    };
  }
}

// --- Executable Checks ---

/**
 * Check if a command/executable is available in the system PATH
 * @param cmd The command to check (e.g., 'node', 'python')
 * @returns CheckResult
 */
export async function which(cmd: string): Promise<CheckResult> {
  try {
    // Use 'where' on Windows and 'which' on Unix-like systems
    const command = os.platform() === 'win32' ? `where ${cmd}` : `which ${cmd}`;
    const { stdout } = await execAsync(command, { retryCount: 2, retryDelay: 1000 });
    
    // On Windows, 'where' can return multiple paths, one per line
    const paths = stdout.trim().split('\
').filter(p => p.length > 0);
    
    if (paths.length > 0) {
      return {
        name: `Executable: ${cmd}`,
        passed: true,
        message: `Found ${cmd} at: ${paths[0]}`,
        severity: 'info'
      };
    } else {
      // This case should not happen if execAsync doesn't throw, but just in case
      return {
        name: `Executable: ${cmd}`,
        passed: false,
        message: `Command '${cmd}' not found in PATH`,
        severity: 'blocking',
        fix: getExecutableFix(cmd)
      };
    }
  } catch (error) {
    return {
      name: `Executable: ${cmd}`,
      passed: false,
      message: `Command '${cmd}' not found in PATH: ${error}`,
      severity: 'blocking',
      fix: getExecutableFix(cmd)
    };
  }
}

/**
 * Get a fix suggestion for a missing executable
 * @param cmd The command that is missing
 * @returns A string with installation instructions
 */
function getExecutableFix(cmd: string): string {
  // This is a very basic fix suggestion. In a real implementation,
  // you would have a more comprehensive database of how to install common commands.
  const platform = os.platform();
  switch (cmd) {
    case 'node':
      return getNodeInstallFix();
    case 'python':
      switch (platform) {
        case 'win32':
          return 'Install Python using winget: winget install Python.Python.3';
        case 'darwin':
          return 'Install Python using brew: brew install python';
        case 'linux':
          return 'Install Python using your package manager, e.g., apt: sudo apt update && sudo apt install python3';
        default:
          return 'Please install Python from https://www.python.org/';
      }
    default:
      return `Please install '${cmd}' using your system's package manager or from its official source.`;
  }
}

// --- Helper Function ---

/**
 * A promise-based wrapper for child_process.exec with retry logic
 * @param command The command to execute
 * @param options.retryCount Number of times to retry on failure (default: 2 for IO)
 * @param options.retryDelay Delay between retries in milliseconds (default: 1000)
 * @returns A promise that resolves with the stdout and stderr
 */
function execAsync(
  command: string, 
  options: { retryCount?: number; retryDelay?: number } = {}
): Promise<{ stdout: string; stderr: string }> {
  const { retryCount = 2, retryDelay = 1000 } = options;
  
  return new Promise((resolve, reject) => {
    const attempt = (retriesLeft: number) => {
      child_process.exec(command, { timeout: 10000 }, (error: child_process.ExecException | null, stdout: string, stderr: string) => {
        if (error) {
          if (retriesLeft > 0) {
            console.warn(`Command '${command}' failed, retrying in ${retryDelay}ms... (${retriesLeft} retries left)`);
            setTimeout(() => attempt(retriesLeft - 1), retryDelay);
          } else {
            reject(error);
          }
        } else {
          resolve({ stdout, stderr });
        }
      });
    };
    
    attempt(retryCount);
  });
}