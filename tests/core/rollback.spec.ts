// tests/core/rollback.spec.ts

import { RollbackManager, RollbackError } from '../../src/core/rollback';

describe('RollbackManager', () => {
  it('should execute rollback actions in reverse order', async () => {
    const rollbackManager = new RollbackManager();
    const actions: string[] = [];
    
    rollbackManager.addRollbackAction(async () => {
      actions.push('action1');
    });
    
    rollbackManager.addRollbackAction(async () => {
      actions.push('action2');
    });
    
    const originalError = new Error('Original error');
    
    try {
      await rollbackManager.rollback(originalError);
      // This line should not be reached
      expect(true).toBe(false);
    } catch (error: any) {
      expect(error).toBeInstanceOf(RollbackError);
      expect(error.originalError).toBe(originalError);
      expect(actions).toEqual(['action2', 'action1']);
    }
  });

  it('should continue with other rollback actions if one fails', async () => {
    const rollbackManager = new RollbackManager();
    const actions: string[] = [];
    
    rollbackManager.addRollbackAction(async () => {
      actions.push('action1');
      throw new Error('Action 1 failed');
    });
    
    rollbackManager.addRollbackAction(async () => {
      actions.push('action2');
    });
    
    const originalError = new Error('Original error');
    
    try {
      await rollbackManager.rollback(originalError);
      // This line should not be reached
      expect(true).toBe(false);
    } catch (error: any) {
      expect(error).toBeInstanceOf(RollbackError);
      expect(error.originalError).toBe(originalError);
      // Both actions should have been attempted
      expect(actions).toEqual(['action2', 'action1']);
    }
  });
});