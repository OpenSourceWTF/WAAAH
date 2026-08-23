import React, { useState, useRef, useEffect } from 'react';
import { Badge } from "@/components/ui/badge";
import { MessageCircle } from "lucide-react";
import type { Task } from '../types';
import { useTheme } from '@/contexts/ThemeContext';
import { buildTimeline, getThemeClasses } from './utils';
import { StatusIndicator } from './StatusIndicator';
import { ResponseBubble } from './ResponseBubble';
import { MessageBubble } from './MessageBubble';
import { InputArea } from './InputArea';
import type { PendingImage } from './types';

interface MessageThreadProps {
  task: Task;
  width: number;
  onSendComment: (
    taskId: string,
    content: string,
    replyTo?: string,
    images?: Array<{ id: string; dataUrl: string; mimeType: string; name: string }>
  ) => void;
  onPreviewImage: (url: string) => void;
}

export const MessageThread: React.FC<MessageThreadProps> = ({
  task,
  width,
  onSendComment,
  onPreviewImage,
}) => {
  const { theme } = useTheme();
  const themeClasses = getThemeClasses(theme);
  const { rounds } = themeClasses;

  const [replyToId, setReplyToId] = useState<string | null>(null);
  const replyToMsg = task.messages?.find(m => m.id === replyToId);

  const [inputMessage, setInputMessage] = useState('');
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'instant' });
    }, 50);
    return () => clearTimeout(timer);
  }, [task.id, task.messages?.length]);

  const handleReply = (msgId: string) => setReplyToId(msgId);
  const handleCancelReply = () => setReplyToId(null);

  const handleSendMessage = () => {
    if (inputMessage.trim() || pendingImages.length > 0) {
      onSendComment(
        task.id,
        inputMessage.trim(),
        replyToId || undefined,
        pendingImages.length > 0 ? pendingImages : undefined
      );
      setInputMessage('');
      setPendingImages([]);
      handleCancelReply();
    }
  };

  const timelineItems = buildTimeline(task);
  const unreadCount = task.messages?.filter(m => m.role === 'user' && m.isRead === false).length ?? 0;

  return (
    <div className="flex-shrink-0 flex flex-col border-l-2 border-primary/30" style={{ width }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-primary/10 border-b border-primary/20">
        <div className="flex items-center gap-2">
          <MessageCircle className="h-4 w-4 text-primary" />
          <span className="text-sm font-bold text-primary">MESSAGES</span>
          {unreadCount > 0 && (
            <Badge className={`${rounds} bg-amber-500 text-white text-xs px-1.5 py-0.5`}>
              {unreadCount} PENDING
            </Badge>
          )}
        </div>
      </div>

      {/* Message List with Interleaved Timeline */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 bg-black/20">
        {/* Prompt Injection */}
        <div className="flex gap-2 justify-start">
          <div className={`max-w-[90%] p-3 text-xs bg-amber-600 text-white shadow-sm ${rounds}`}>
            <div className="flex items-center gap-2 mb-2">
              <Badge className={`bg-amber-800 text-white text-compact px-1.5 py-0.5 ${rounds}`}>PROMPT</Badge>
              <span className="text-compact opacity-70">
                {new Date(task.createdAt || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
            <div className="whitespace-pre-wrap break-words font-mono">{task.prompt}</div>
          </div>
        </div>

        {/* Timeline */}
        {timelineItems.length === 0 ? (
          <div className="text-center text-primary/40 text-xs py-4">
            No messages yet. Send a comment below.
          </div>
        ) : (
          timelineItems.map((item, idx) => {
            if (item.type === 'status') {
              return <StatusIndicator key={`status-${idx}`} evt={item.data} themeClasses={themeClasses} />;
            }
            if (item.type === 'response') {
              return (
                <ResponseBubble key={`response-${idx}`} task={task} timestamp={item.timestamp} themeClasses={themeClasses} />
              );
            }
            return (
              <MessageBubble
                key={`msg-${idx}`}
                msg={item.data}
                task={task}
                replyToId={replyToId}
                themeClasses={themeClasses}
                onReply={handleReply}
                onPreviewImage={onPreviewImage}
              />
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <InputArea
        inputMessage={inputMessage}
        setInputMessage={setInputMessage}
        pendingImages={pendingImages}
        setPendingImages={setPendingImages}
        replyToId={replyToId}
        replyToMsg={replyToMsg}
        themeClasses={themeClasses}
        onCancelReply={handleCancelReply}
        onSendMessage={handleSendMessage}
        onPreviewImage={onPreviewImage}
      />
    </div>
  );
};

export default MessageThread;
