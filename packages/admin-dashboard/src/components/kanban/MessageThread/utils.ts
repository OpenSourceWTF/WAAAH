import type { Task } from '../types';
import type { TimelineItem } from './types';

export function buildTimeline(task: Task): TimelineItem[] {
  const items: TimelineItem[] = [];

  task.messages?.forEach(msg => {
    items.push({ type: 'message', data: msg, timestamp: msg.timestamp });
  });

  task.history?.forEach(evt => {
    items.push({ type: 'status', data: evt, timestamp: evt.timestamp });
  });

  if (task.response && task.completedAt) {
    items.push({ type: 'response', timestamp: task.completedAt });
  }

  items.sort((a, b) => a.timestamp - b.timestamp);

  return items;
}

export function getThemeClasses(theme: string): { rounds: string; roundsLg: string; roundsFull: string } {
  const isWaaah = theme === 'WAAAH';
  return {
    rounds: isWaaah ? '' : 'rounded-md',
    roundsLg: isWaaah ? '' : 'rounded-lg',
    roundsFull: isWaaah ? '' : 'rounded-full',
  };
}
