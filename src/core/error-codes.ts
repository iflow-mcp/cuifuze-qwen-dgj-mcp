// src/core/error-codes.ts

/**
 * Error codes for the MCP Manager.
 * These codes are used in audit logs and API responses to provide
 * a standardized way to identify errors.
 */

// Registry/Network related errors
export const REGISTRY_NOT_FOUND = 'REGISTRY_001';
export const REGISTRY_NETWORK_ERROR = 'REGISTRY_002';
export const REGISTRY_INVALID_RESPONSE = 'REGISTRY_003';

// Configuration file related errors
export const CONFIG_READ_ERROR = 'CONFIG_001';
export const CONFIG_WRITE_ERROR = 'CONFIG_002';
export const CONFIG_BACKUP_ERROR = 'CONFIG_003';
export const CONFIG_RESTORE_ERROR = 'CONFIG_004';
export const CONFIG_VALIDATION_ERROR = 'CONFIG_005';
export const CONFIG_PARSE_ERROR = 'CONFIG_006';

// Installation related errors
export const INSTALL_PREINSTALL_FAILED = 'INSTALL_001';
export const INSTALL_POSTINSTALL_FAILED = 'INSTALL_002';
export const INSTALL_SCRIPT_EXECUTION_ERROR = 'INSTALL_003';
export const INSTALL_ENV_CHECK_FAILED = 'INSTALL_004';
export const INSTALL_PACKAGE_VALIDATION_FAILED = 'INSTALL_005';

// Uninstallation related errors
export const UNINSTALL_SCRIPT_EXECUTION_ERROR = 'UNINSTALL_001';
export const UNINSTALL_CONFIG_REMOVE_ERROR = 'UNINSTALL_002';

// Environment check related errors
export const ENV_NODE_VERSION_MISMATCH = 'ENV_001';
export const ENV_MISSING_PACKAGE_MANAGER = 'ENV_002';
export const ENV_MISSING_EXECUTABLE = 'ENV_003';
export const ENV_MISSING_ENV_VAR = 'ENV_004';

// Rollback related errors
export const ROLLBACK_FAILED = 'ROLLBACK_001';

// Generic errors
export const UNKNOWN_ERROR = 'GENERIC_001';