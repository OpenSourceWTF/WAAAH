/**
 * Hybrid Task Scheduler
 * 
 * Manages the periodic task assignment and cleanup cycle:
 * - Requeues tasks stuck in PENDING_ACK (ACK timeout)
 * - Unblocks tasks with satisfied dependencies
 * - Assigns QUEUED tasks to waiting agents
 * - Rebalances tasks from offline agents
 * 
 * @module state/scheduler
 */

import type { Task, TaskStatus, WorkspaceContext, StandardCapability } from '@opensourcewtf/waaah-types';
import { ACK_TIMEOUT_MS, SCHEDULER_INTERVAL_MS, STALE_TASK_TIMEOUT_MS } from './constants.js';
import { areDependenciesMet } from './services/task-lifecycle-service.js';

/**
 * Interface for the task queue operations needed by the scheduler.
 */
export interface ISchedulerQueue {
  /** Get pending ACKs map */
  getPendingAcks(): Map<string, { taskId: string; agentId: string; sentAt: number }>;
  /** Get waiting agents map (agentId -> capabilities) */
  getWaitingAgents(): Map<string, { capabilities: StandardCapability[]; workspaceContext?: WorkspaceContext }>;
  /** Force retry a task (reset to QUEUED) */
  forceRetry(taskId: string): { success: boolean; error?: string };
  /** Update task status */
  updateStatus(taskId: string, status: TaskStatus): void;
  /** Find and reserve a matching agent for a task */
  findAndReserveAgent(task: Task): string | null;
  /** Get task by ID (from memory or DB) */
  getTask(taskId: string): Task | undefined;
  getTaskFromDB(taskId: string): Task | undefined;
  /** Get tasks by status */
  getByStatus(status: TaskStatus): Task[];
  getByStatuses(statuses: TaskStatus[]): Task[];
  /** Get busy agent IDs */
  getBusyAgentIds(): string[];
  /** Get tasks assigned to an agent */
  getAssignedTasksForAgent(agentId: string): Task[];
  /** Database access for agent staleness check */
  getAgentLastSeen(agentId: string): number | undefined;
  /** Get last progress timestamp for a task */
  getTaskLastProgress(taskId: string): number | undefined;
  /** Update task's last progress timestamp */
  touchTask(taskId: string): void;
}

/**
 * HybridScheduler manages periodic task assignment and queue maintenance.
 */
export class HybridScheduler {
  private intervalHandle: NodeJS.Timeout | null = null;

  constructor(private queue: ISchedulerQueue) { }

  /**
   * Starts the scheduler loop.
   * @param intervalMs - Interval between scheduler cycles (default: 10s)
   */
  start(intervalMs: number = SCHEDULER_INTERVAL_MS): void {
    if (this.intervalHandle) return;

    console.log('[Scheduler] Starting Hybrid Task Scheduler...');
    this.intervalHandle = setInterval(() => {
      this.runCycle();
    }, intervalMs);
  }

  /**
   * Stops the scheduler loop.
   */
  stop(): void {
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
      console.log('[Scheduler] Stopped.');
    }
  }

  /**
   * Runs a single scheduler cycle.
   * Called automatically by the interval, or can be invoked manually for testing.
   */
  runCycle(): void {
    try {
      this.requeueStuckTasks();
      this.checkBlockedTasks();
      this.assignPendingTasks();
      this.rebalanceStaleTasks();
    } catch (e: unknown) {
      console.error(`[Scheduler] Cycle error: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  /**
   * Step 1: Requeue tasks stuck in PENDING_ACK for too long
   */
  private requeueStuckTasks(): void {
    const now = Date.now();
    const pendingAcks = this.queue.getPendingAcks();

    for (const [taskId, pending] of pendingAcks.entries()) {
      if (now - pending.sentAt > ACK_TIMEOUT_MS) {
        console.log(`[Scheduler] Task ${taskId} stuck in PENDING_ACK for >30s. Requeuing...`);
        this.queue.forceRetry(taskId);
      }
    }
  }

  /**
   * Step 1.5: Check BLOCKED tasks for satisfied dependencies
   * Only unblocks tasks that have dependencies AND all dependencies are complete.
   * Tasks blocked for clarification/decision reasons (no dependencies) must be
   * explicitly unblocked via answer_task.
   */
  private checkBlockedTasks(): void {
    const blockedTasks = this.queue.getByStatus('BLOCKED');

    for (const task of blockedTasks) {
      // Only check tasks that have dependencies - others are blocked for non-dependency reasons
      if (!task.dependencies || task.dependencies.length === 0) {
        // Task is blocked for clarification/decision - leave it alone
        continue;
      }

      const getTaskFn = (id: string) => this.queue.getTask(id) || this.queue.getTaskFromDB(id);
      if (areDependenciesMet(task, getTaskFn)) {
        console.log(`[Queue] Task ${task.id} dependencies met. Unblocking -> QUEUED`);
        this.queue.updateStatus(task.id, 'QUEUED');
      }
    }
  }

  /**
   * Step 2: Proactively assign ALL QUEUED tasks to waiting agents
   */
  private assignPendingTasks(): void {
    const queuedTasks = this.queue.getByStatuses(['QUEUED', 'APPROVED_QUEUED'])
      .sort((a: Task, b: Task) => {
        const pScores: Record<string, number> = { critical: 3, high: 2, normal: 1 };
        const scoreA = pScores[a.priority] || 1;
        const scoreB = pScores[b.priority] || 1;
        if (scoreA !== scoreB) return scoreB - scoreA; // Higher priority first
        return a.createdAt - b.createdAt; // Older first
      });

    if (queuedTasks.length === 0) return;

    // Filter out tasks with unmet dependencies
    const getTaskFn = (id: string) => this.queue.getTask(id) || this.queue.getTaskFromDB(id);
    const assignableTasks = queuedTasks.filter(task => areDependenciesMet(task, getTaskFn));

    if (assignableTasks.length === 0) return;

    const waitingAgents = this.queue.getWaitingAgents();
    console.log(`[Scheduler] assignPendingTasks: ${assignableTasks.length} assignable (${queuedTasks.length} total queued), ${waitingAgents.size} waiting`);

    if (waitingAgents.size > 0) {
      const agents = Array.from(waitingAgents.entries()).map(([id, details]) => `${id}(${details.capabilities.join(',')})`).join(', ');
      console.log(`[Scheduler] Waiting agents: ${agents}`);
    }

    for (const task of assignableTasks) {
      if (waitingAgents.size === 0) {
        console.log(`[Scheduler] No waiting agents remaining. Stopping.`);
        break;
      }

      const reservedAgentId = this.queue.findAndReserveAgent(task);

      if (reservedAgentId) {
        console.log(`[Scheduler] ✓ Assigned task ${task.id} to agent ${reservedAgentId}`);
      } else {
        console.log(`[Scheduler] ✗ No matching agent for task ${task.id} (to=${JSON.stringify(task.to)})`);
      }
    }
  }

  /**
   * Step 3: Requeue stale tasks (no activity for 30 minutes)
   * 
   * Changed from agent-based orphan detection to task-based staleness.
   * This is more accurate because:
   * - An agent might be online but stuck on a different task
   * - A task might need requeue even if the agent is technically alive
   */
  private rebalanceStaleTasks(): void {
    const now = Date.now();
    const inProgressTasks = this.queue.getByStatuses(['IN_PROGRESS', 'ASSIGNED']);

    if (inProgressTasks.length === 0) return;

    for (const task of inProgressTasks) {
      const lastProgress = this.queue.getTaskLastProgress(task.id);
      // Use createdAt as fallback if no progress recorded yet
      const lastActivity = lastProgress || task.createdAt;

      if (now - lastActivity > STALE_TASK_TIMEOUT_MS) {
        console.log(`[Scheduler] Task ${task.id} stale (no activity for 30+ min). Requeuing...`);
        this.queue.forceRetry(task.id);
      }
    }
  }
}

export { SCHEDULER_INTERVAL_MS, ACK_TIMEOUT_MS, STALE_TASK_TIMEOUT_MS };
