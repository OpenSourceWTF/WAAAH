import React from 'react';
import type { StatusData, ThemeClasses } from './types';

interface StatusIndicatorProps {
  evt: StatusData;
  themeClasses: ThemeClasses;
}

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({ evt, themeClasses }) => {
  const { roundsFull } = themeClasses;

  return (
    <div className="flex justify-center my-1">
      <div className={`flex items-center gap-1.5 text-compact text-primary/40 px-2 py-0.5 ${roundsFull}`}>
        <span className={`h-1 w-1 bg-primary/30 ${roundsFull}`} />
        <span className="font-mono uppercase tracking-wider">{evt.status}</span>
        <span className="opacity-60">
          {new Date(evt.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>
    </div>
  );
};
