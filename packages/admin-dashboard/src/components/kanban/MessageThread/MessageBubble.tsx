import React from 'react';
import { Badge } from "@/components/ui/badge";
import { Reply, CornerDownRight, CheckCircle } from "lucide-react";
import type { Task } from '../types';
import type { MessageData, ThemeClasses } from './types';

interface MessageBubbleProps {
  msg: MessageData;
  task: Task;
  replyToId: string | null;
  themeClasses: ThemeClasses;
  onReply: (msgId: string) => void;
  onPreviewImage: (url: string) => void;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  msg,
  task,
  replyToId,
  themeClasses,
  onReply,
  onPreviewImage,
}) => {
  const { rounds } = themeClasses;
  const parentMsg = msg.replyTo ? task.messages?.find(m => m.id === msg.replyTo) : null;
  const hasAgentReply = msg.role === 'user' && task.messages?.some(m => m.replyTo === msg.id && m.role === 'agent');
  const isUser = msg.role === 'user';

  return (
    <div className={`flex gap-2 animate-message-in ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[80%] p-3 text-xs shadow-sm ${rounds} ${
          isUser
            ? 'bg-blue-600 text-white'
            : 'bg-slate-800 text-slate-100 border border-slate-700'
        } ${replyToId === msg.id ? 'ring-2 ring-yellow-400' : ''}`}
      >
        {parentMsg && (
          <div className="flex items-center gap-1 mb-2 text-compact opacity-70 bg-black/20 px-2 py-1 -mx-1">
            <CornerDownRight className="h-2.5 w-2.5 shrink-0" />
            <span className="truncate italic">Re: {parentMsg.content.slice(0, 40)}...</span>
          </div>
        )}
        <div className="flex items-center gap-2 mb-2">
          <span className={`font-bold ${isUser ? 'text-primary' : 'text-blue-400'}`}>
            {isUser ? 'YOU' : (msg.metadata?.agentId as string || task.assignedTo || 'AGENT')}
          </span>
          <span className="text-compact opacity-50">
            {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          {isUser && msg.isRead === false && (
            <Badge className={`bg-amber-500 text-white text-compact px-1 py-0 ${rounds}`}>PENDING</Badge>
          )}
          {isUser && msg.isRead === true && !hasAgentReply && (
            <Badge className={`bg-yellow-500 text-black text-compact px-1 py-0 ${rounds}`}>PENDING</Badge>
          )}
          {isUser && hasAgentReply && (
            <span title="Replied"><CheckCircle className="h-3 w-3 text-green-500" /></span>
          )}
        </div>
        <p className="whitespace-pre-wrap break-words">{msg.content}</p>
        {msg.images && msg.images.length > 0 && (
          <div className="flex gap-2 mt-2 flex-wrap">
            {msg.images.map((img: { dataUrl: string; name?: string }, imgIdx: number) => (
              <img
                key={imgIdx}
                src={img.dataUrl}
                alt={img.name || 'Image'}
                className={`max-h-24 border border-primary/20 cursor-pointer hover:opacity-80 ${rounds}`}
                onClick={() => onPreviewImage(img.dataUrl)}
              />
            ))}
          </div>
        )}
        {msg.id && msg.role === 'agent' && (
          <button
            onClick={() => onReply(msg.id!)}
            className="mt-1 flex items-center gap-1 text-compact text-primary/50 hover:text-primary"
          >
            <Reply className="h-3 w-3" /> Reply
          </button>
        )}
      </div>
    </div>
  );
};
