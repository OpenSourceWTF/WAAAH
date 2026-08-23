import type { Task } from '../types';

export interface PendingImage {
  id: string;
  dataUrl: string;
  name: string;
  mimeType: string;
}

export interface ThemeClasses {
  rounds: string;
  roundsLg: string;
  roundsFull: string;
}

export type MessageData = NonNullable<Task['messages']>[0];
export type StatusData = NonNullable<Task['history']>[0];

export type TimelineItem =
  | { type: 'message'; data: MessageData; timestamp: number }
  | { type: 'status'; data: StatusData; timestamp: number }
  | { type: 'response'; timestamp: number };
