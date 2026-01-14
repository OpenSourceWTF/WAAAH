/**
 * EvictionService - Agent eviction management
 * 
 * Handles queuing and consuming eviction signals for agents.
 * Evictions are stored in the database for reliability.
 * 
 * Extracted from queue.ts for single-responsibility principle.
 */
import type { Database } from 'better-sqlite3';
import type { EventEmitter } from 'events';
import { EvictionSignal as SharedEvictionSignal } from '@opensourcewtf/waaah-types';

export type EvictionAction = 'RESTART' | 'SHUTDOWN';

// Local interface for internal use (database mapping)
interface LocalEvictionSignal {
  reason: string;
  action: EvictionAction;
}

// Re-export specific parts if needed, or just use the shared one
export type EvictionSignal = SharedEvictionSignal;

/**
 * Interface for eviction service to allow mocking in tests.
 */
export interface IEvictionService {
  queueEviction(agentId: string, reason: string, action: EvictionAction): void;
  popEviction(agentId: string): EvictionSignal | null;
}

/**
 * Manages agent eviction signals using database-backed state.
 */
export class EvictionService implements IEvictionService {
  constructor(
    private readonly db: Database,
    private readonly emitter?: EventEmitter
  ) { }

  /**
   * Queues an eviction for an agent.
   * For SHUTDOWN action, also removes agent from waiting state and deletes from registry.
   * 
   * @param agentId - The agent to evict
   * @param reason - Human-readable reason for eviction
   * @param action - Either 'RESTART' (graceful) or 'SHUTDOWN' (immediate removal)
   */
  queueEviction(agentId: string, reason: string, action: EvictionAction): void {
    // Check existing eviction - don't downgrade SHUTDOWN to RESTART
    const existing = this.db.prepare(
      'SELECT eviction_action FROM agents WHERE id = ? AND eviction_requested = 1'
    ).get(agentId) as { eviction_action?: string } | undefined;

    if (existing?.eviction_action === 'SHUTDOWN' && action === 'RESTART') {
      return;
    }

    // Clear waiting state immediately so agent shows as offline
    this.db.prepare('UPDATE agents SET waitingSince = NULL WHERE id = ?').run(agentId);

    if (action === 'SHUTDOWN') {
      // For SHUTDOWN: Delete agent from registry entirely
      // Agent will need to re-register to appear again
      this.db.prepare('DELETE FROM agents WHERE id = ?').run(agentId);
      console.log(`[Eviction] SHUTDOWN: Removed agent ${agentId} from registry (${reason})`);
    } else {
      // For RESTART: Just set eviction flag - agent will get signal on next poll
      this.db.prepare(
        'UPDATE agents SET eviction_requested = 1, eviction_reason = ?, eviction_action = ? WHERE id = ?'
      ).run(reason, action, agentId);
      console.log(`[Eviction] Queued eviction for ${agentId}: ${action} (${reason})`);
    }

    this.emitter?.emit('eviction', agentId);
  }

  /**
   * Checks for and consumes a pending eviction signal.
   * 
   * @param agentId - The agent to check
   * @returns The eviction signal if one exists, null otherwise
   */
  popEviction(agentId: string): EvictionSignal | null {
    const row = this.db.prepare(
      'SELECT eviction_reason, eviction_action FROM agents WHERE id = ? AND eviction_requested = 1'
    ).get(agentId) as { eviction_reason?: string; eviction_action?: string } | undefined;

    // console.log(`[Eviction] popEviction(${agentId}) found:`, row);

    if (row) {
      // Clear the eviction
      this.db.prepare(
        'UPDATE agents SET eviction_requested = 0, eviction_reason = NULL, eviction_action = NULL WHERE id = ?'
      ).run(agentId);

      const action = (row.eviction_action || 'RESTART') as EvictionAction;
      return {
        controlSignal: 'EVICT',
        reason: row.eviction_reason || 'Unknown reason',
        action: action
      };
    }
    return null;
  }
}
