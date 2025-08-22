// src/core/rollback.ts

/**
 * RollbackError is a custom error class for rollback operations.
 * It includes information about the original error that triggered the rollback
 * and the error that occurred during the rollback itself (if any).
 */
export class RollbackError extends Error {
  originalError: Error;
  rollbackError?: Error;

  constructor(message: string, originalError: Error, rollbackError?: Error) {
    super(message);
    this.name = 'RollbackError';
    this.originalError = originalError;
    this.rollbackError = rollbackError;

    // Set the prototype explicitly to ensure instanceof works correctly
    Object.setPrototypeOf(this, RollbackError.prototype);
  }
}

/**
 * RollbackManager manages rollback operations for MCP package installations.
 * It provides a structured way to handle errors and revert changes.
 */
export class RollbackManager {
  private rollbackActions: Array<() => Promise<void>> = [];

  /**
   * Add a rollback action to the queue.
   * @param action A function that performs the rollback step.
   */
  addRollbackAction(action: () => Promise<void>): void {
    this.rollbackActions.push(action);
  }

  /**
   * Execute all rollback actions in reverse order.
   * @param originalError The original error that triggered the rollback.
   */
  async rollback(originalError: Error): Promise<void> {
    // Execute rollback actions in reverse order
    for (let i = this.rollbackActions.length - 1; i >= 0; i--) {
      try {
        await this.rollbackActions[i]();
      } catch (rollbackError: any) {
        // If a rollback action fails, log it and continue with the next one
        console.error(`Rollback action ${i} failed: ${rollbackError.message}`);
        // Do not re-throw here, as we want to attempt all rollback actions
        // The main error will be wrapped in a RollbackError
      }
    }
    
    // After all rollback actions are attempted, throw a RollbackError
    // that contains the original error and any rollback errors
    throw new RollbackError(
      'Operation failed and rollback was attempted.',
      originalError
    );
  }
}