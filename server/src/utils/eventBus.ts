import { EventEmitter } from 'node:events';

/**
 * Simple Node.js EventEmitter for LifeLink server-side activity notifications.
 * Demonstrates the AP syllabus EventEmitter pattern (on, emit, once).
 */
class LifeLinkEventBus extends EventEmitter {}

export const activityEventBus = new LifeLinkEventBus();

// Log significant domain events cleanly in non-test environments
activityEventBus.on('domain:event', (payload: { entityType: string; action: string; entityId: string }) => {
  if (process.env.NODE_ENV !== 'test') {
    console.log(
      `[LifeLink Event] ${payload.entityType} | ${payload.action} | ID=${payload.entityId}`
    );
  }
});
