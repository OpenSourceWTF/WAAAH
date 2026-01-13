import React, { useState, useEffect } from 'react';
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { X, Clock, User, FileText, CheckCircle, RefreshCw, XCircle, ChevronDown, RotateCcw, Edit, Plus, Save } from "lucide-react";
import { DiffViewer } from "@/components/DiffViewer";
import type { Task } from './types';
import { getStatusBadgeClass, getTaskDuration, formatTaskTitle, getProgressUpdates, formatDate } from './utils';
import { ImagePreviewModal } from './ImagePreviewModal';
import { MessageThread } from './MessageThread';
import { TimelineTab } from './TimelineTab';

interface ExpandedCardViewProps {
  task: Task;
  onClose: () => void;
  onSendComment: (taskId: string, content: string, replyTo?: string, images?: Array<{ id: string; dataUrl: string; mimeType: string; name: string }>) => void;
  onApproveTask: (e: React.MouseEvent, id: string) => void;
  onRejectTask: (id: string, feedback: string) => void;
  onUnblockTask?: (taskId: string, reason: string) => void;
  onRetryTask: (e: React.MouseEvent, id: string) => void;
  onCancelTask: (e: React.MouseEvent, id: string) => void;
  onAddReviewComment: (taskId: string, filePath: string, lineNumber: number | null, content: string) => void;
  onUpdateTask?: (taskId: string, updates: Record<string, any>) => Promise<void>;
}

export const ExpandedCardView: React.FC<ExpandedCardViewProps> = ({
  task,
  onClose,
  onSendComment,
  onApproveTask,
  onRetryTask,
  onCancelTask,
  onAddReviewComment,
  onRejectTask,
  onUnblockTask,
  onUpdateTask
}) => {
  const progressUpdates = getProgressUpdates(task) || [];
  const latestProgress = progressUpdates.length > 0 ? progressUpdates[progressUpdates.length - 1] : null;
  const canCancel = ['QUEUED', 'ASSIGNED', 'PENDING_ACK', 'PROCESSING', 'IN_PROGRESS'].includes(task.status);
  const canRetry = ['FAILED', 'CANCELLED', 'ASSIGNED', 'QUEUED', 'PENDING_ACK'].includes(task.status);
  const canApprove = ['REVIEW', 'IN_REVIEW', 'PENDING_RES'].includes(task.status);
  const canUnblock = task.status === 'BLOCKED';

  // Image preview state
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Unblock modal state
  const [showUnblockModal, setShowUnblockModal] = useState(false);
  const [unblockReason, setUnblockReason] = useState('');

  // Reject modal state
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectFeedback, setRejectFeedback] = useState('');

  // Resizable messenger width (persisted)
  const [messagesWidth, setMessagesWidth] = useState(() => {
    const saved = localStorage.getItem('waaah-messages-width');
    return saved ? Math.max(300, Math.min(700, parseInt(saved, 10))) : 400;
  });
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (!isDragging) return;
    const handleMouseMove = (e: MouseEvent) => {
      const newWidth = window.innerWidth - e.clientX - 20;
      setMessagesWidth(Math.max(300, Math.min(700, newWidth)));
    };
    const handleMouseUp = () => {
      setIsDragging(false);
      localStorage.setItem('waaah-messages-width', String(messagesWidth));
    };
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, messagesWidth]);

  // File navigator state
  const [fileStats, setFileStats] = useState<import('@/utils/diffParser').FileStats[]>([]);
  const [jumpToFile, setJumpToFile] = useState<((path: string) => void) | null>(null);
  const [navigatorOpen, setNavigatorOpen] = useState(false);

  // Close navigator when clicking outside (simple version)
  useEffect(() => {
    if (navigatorOpen) {
      const close = () => setNavigatorOpen(false);
      document.addEventListener('click', close);
      return () => document.removeEventListener('click', close);
    }
  }, [navigatorOpen]);

  // Context editing state (merged from ContextTab)
  const [isEditingContext, setIsEditingContext] = useState(false);
  const [editedWorkspace, setEditedWorkspace] = useState<{ type: string; repoId: string; branch?: string; path?: string }>(
    task.workspaceContext || { type: 'local', repoId: '', branch: '', path: '' }
  );
  const [editedCapabilities, setEditedCapabilities] = useState<string[]>(
    task.to?.requiredCapabilities || []
  );
  const [newCapability, setNewCapability] = useState('');

  // Update local state when task changes (unless currently editing)
  useEffect(() => {
    if (!isEditingContext) {
      setEditedWorkspace(task.workspaceContext || { type: 'local', repoId: '', branch: '', path: '' });
      setEditedCapabilities(task.to?.requiredCapabilities || []);
    }
  }, [task, isEditingContext]);

  const handleSaveContext = async () => {
    if (!onUpdateTask) return;
    try {
      await onUpdateTask(task.id, {
        workspaceContext: editedWorkspace,
        requiredCapabilities: editedCapabilities
      });
      setIsEditingContext(false);
    } catch (e) {
      console.error("Failed to update context", e);
    }
  };

  return (
    <div
      key={task.id}
      className="absolute inset-0 z-20 bg-card border-2 border-primary flex flex-col animate-in zoom-in-95 duration-200 fill-mode-forwards shadow-lg shadow-primary/30"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b-2 border-primary/30 bg-primary/10 flex-shrink-0">
        <div className="flex items-center gap-3">
          <Badge className={getStatusBadgeClass(task.status)}>{task.status}</Badge>
          <span className="font-mono text-xs text-primary/70">{task.id}</span>
        </div>
        <div className="flex items-center gap-2">
          {task.assignedTo && (
            <Badge variant="outline" className="text-xs border-primary/50">
              <User className="h-3 w-3 mr-1" />
              {task.assignedTo}
            </Badge>
          )}
          {task.createdAt && (
            <Badge variant="outline" className="text-xs border-primary/30">
              <Clock className="h-3 w-3 mr-1" />
              {getTaskDuration(task)}
            </Badge>
          )}
          {/* Action buttons in header */}
          {canApprove && (
            <Button variant="default" size="sm" className="h-8 gap-1 text-xs bg-green-600 hover:bg-green-700 text-white uppercase"
              onClick={(e) => { onApproveTask(e, task.id); onClose(); }}>
              <CheckCircle className="h-3 w-3" /> APPROVE
            </Button>
          )}
          {canApprove && (
            <Button variant="default" size="sm" className="h-8 gap-1 text-xs bg-purple-600 hover:bg-purple-700 text-white uppercase"
              onClick={() => setShowRejectModal(true)}>
              <RotateCcw className="h-3 w-3" /> REJECT
            </Button>
          )}
          {canUnblock && onUnblockTask && (
            <Button variant="default" size="sm" className="h-8 gap-1 text-xs bg-orange-600 hover:bg-orange-700 text-white uppercase"
              onClick={() => setShowUnblockModal(true)}>
              <RefreshCw className="h-3 w-3" /> UNBLOCK
            </Button>
          )}
          {canRetry && (
            <Button variant="outline" size="sm" className="h-8 gap-1 text-xs border-primary text-primary hover:bg-primary hover:text-black uppercase"
              onClick={(e) => { onRetryTask(e, task.id); onClose(); }}>
              <RefreshCw className="h-3 w-3" /> RETRY
            </Button>
          )}
          {canCancel && (
            <Button variant="destructive" size="sm" className="h-8 gap-1 text-xs bg-red-600 hover:bg-red-700 uppercase"
              onClick={(e) => { onCancelTask(e, task.id); onClose(); }}>
              <XCircle className="h-3 w-3" /> CANCEL
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-primary hover:text-red-500 hover:bg-red-500/10"
            onClick={onClose}
          >
            <X className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* Progress Bar */}
      {latestProgress && (
        <div className="px-4 py-2 bg-primary/5 border-b border-primary/20 flex-shrink-0">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-primary/70">
              {['COMPLETED', 'FAILED', 'CANCELLED'].includes(task.status)
                ? (task.status === 'COMPLETED' ? 'Complete' : task.status)
                : ((latestProgress.metadata as Record<string, unknown>)?.phase as string || 'In Progress')}
            </span>
            <span className="font-mono text-primary">
              {['COMPLETED', 'FAILED', 'CANCELLED'].includes(task.status) ? '100' : (Number((latestProgress.metadata as Record<string, unknown>)?.percentage) || 0)}%
            </span>
          </div>
          <div className="h-1 bg-primary/20 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ease-out ${task.status === 'COMPLETED' ? 'bg-green-500' :
                ['FAILED', 'CANCELLED'].includes(task.status) ? 'bg-red-500' : 'bg-primary'}`}
              style={{ width: `${['COMPLETED', 'FAILED', 'CANCELLED'].includes(task.status) ? 100 : ((latestProgress.metadata as Record<string, unknown>)?.percentage || 0)}%` }}
            />
          </div>
        </div>
      )}

      {/* Bilateral Layout */}
      <div className="flex-1 flex flex-row min-h-0">
        {/* Left Column: Tabs */}
        <Tabs
          defaultValue={['REVIEW', 'IN_REVIEW', 'PENDING_RES', 'BLOCKED'].includes(task.status) ? 'review' : 'details'}
          className="flex-1 flex flex-col min-h-0 min-w-0"
        >
          <TabsList className="bg-transparent border-b border-primary/20 w-full justify-start rounded-none p-0 h-auto gap-0 flex-shrink-0">
            <TabsTrigger value="details" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-primary/10 px-4 py-2 text-sm flex items-center gap-2">
              <FileText className="h-4 w-4" /> DETAILS
            </TabsTrigger>

            <TabsTrigger value="timeline" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-primary/10 px-4 py-2 text-sm flex items-center gap-2">
              <Clock className="h-4 w-4" /> TIMELINE
            </TabsTrigger>

            <div className="relative flex items-stretch has-[[data-state=active]]:bg-primary/10">
              <TabsTrigger value="review" className="peer rounded-none border-b-2 border-transparent bg-transparent px-4 py-2 text-sm flex items-center gap-2 data-[state=active]:bg-transparent data-[state=active]:border-transparent">
                <CheckCircle className="h-4 w-4" /> REVIEW {fileStats.length > 0 && <span className="text-xs opacity-70">({fileStats.length})</span>}
              </TabsTrigger>
              {fileStats.length > 1 && (
                <>
                  <button
                    onClick={(e) => { e.stopPropagation(); setNavigatorOpen(!navigatorOpen); }}
                    className="w-9 border-l border-r border-primary/20 flex items-center justify-center hover:bg-primary/20 text-primary/70 hover:text-primary transition-colors focus:outline-none"
                  >
                    <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${navigatorOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {navigatorOpen && (
                    <div className="absolute top-full left-0 mt-0 w-64 bg-popover/95 backdrop-blur z-50 shadow-xl border border-primary/20 rounded-b-md overflow-hidden flex flex-col max-h-[60vh] animate-in slide-in-from-top-2 fade-in zoom-in-95 duration-200">
                      <div className="overflow-y-auto p-1 bg-background">
                        {fileStats.map(stat => (
                          <button
                            key={stat.path}
                            className="w-full text-left px-2 py-1.5 hover:bg-primary/10 flex items-center gap-2 group border-b border-primary/10 last:border-0"
                            onClick={() => { jumpToFile?.(stat.path); setNavigatorOpen(false); }}
                          >
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-mono text-primary truncate" title={stat.path}>{stat.path.split('/').pop()}</p>
                              <p className="text-compact text-primary/40 truncate">{stat.path}</p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {stat.additions > 0 && <span className="text-compact text-green-400">+{stat.additions}</span>}
                              {stat.deletions > 0 && <span className="text-compact text-red-400">−{stat.deletions}</span>}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
              <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-primary hidden peer-data-[state=active]:block pointer-events-none" />
            </div>
          </TabsList>

          <div className="flex-1 overflow-y-auto">
            {/* DETAILS TAB - Unified view of prompt and context */}
            <TabsContent value="details" className="m-0 p-4 h-full flex flex-col">
              <div className="flex-1 flex flex-col space-y-4 min-h-0 overflow-y-auto">
                {/* Title - Large and prominent */}
                <div className="shrink-0">
                  <h2 className="font-bold text-xl leading-tight">{formatTaskTitle(task)}</h2>
                </div>

                {/* 2-column metadata grid */}
                <div className="shrink-0 grid grid-cols-2 gap-2 text-sm">
                  {/* Priority */}
                  <div className="bg-black/30 p-2 border border-primary/20">
                    <span className="text-primary/50 text-xs block mb-1">Priority:</span>
                    <Badge className={`text-xs ${task.priority === 'critical' ? 'bg-red-600 text-white' : task.priority === 'high' ? 'bg-orange-500 text-white' : 'bg-primary/20 text-primary'}`}>
                      {task.priority || 'normal'}
                    </Badge>
                  </div>
                  {/* Source */}
                  <div className="bg-black/30 p-2 border border-primary/20">
                    <span className="text-primary/50 text-xs block mb-1">Source:</span>
                    <Badge className={`text-xs ${task.source === 'UI' ? 'bg-blue-500 text-white' : task.source === 'CLI' ? 'bg-green-500 text-white' : 'bg-purple-500 text-white'}`}>
                      {task.source || 'MCP'}
                    </Badge>
                  </div>
                  {/* Created */}
                  <div className="bg-black/30 p-2 border border-primary/20">
                    <span className="text-primary/50 text-xs block mb-1">Created:</span>
                    <span className="font-mono text-sm">{formatDate(task.createdAt)}</span>
                  </div>
                  {/* Updated */}
                  <div className="bg-black/30 p-2 border border-primary/20">
                    <span className="text-primary/50 text-xs block mb-1">Updated:</span>
                    <span className="font-mono text-sm">{formatDate(task.updatedAt || task.createdAt)}</span>
                  </div>
                  {/* Workspace */}
                  <div className="bg-black/30 p-2 border border-primary/20 col-span-2">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-primary/50 text-xs">Workspace:</span>
                      {onUpdateTask && (
                        <Button variant="ghost" size="sm" className="h-5 w-5 p-0 hover:bg-primary/20" onClick={() => setIsEditingContext(!isEditingContext)}>
                          {isEditingContext ? <X className="h-3 w-3" /> : <Edit className="h-3 w-3" />}
                        </Button>
                      )}
                    </div>
                    {isEditingContext ? (
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[10px] text-primary/50 block mb-1">Type</label>
                            <select className="w-full bg-black border border-primary/30 p-1 text-xs" value={editedWorkspace.type || 'local'} onChange={e => setEditedWorkspace({ ...editedWorkspace, type: e.target.value })}>
                              <option value="local">Local</option>
                              <option value="github">GitHub</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[10px] text-primary/50 block mb-1">Repo ID</label>
                            <input className="w-full bg-black border border-primary/30 p-1 text-xs" value={editedWorkspace.repoId || ''} onChange={e => setEditedWorkspace({ ...editedWorkspace, repoId: e.target.value })} placeholder="Owner/Repo" />
                          </div>
                          <div>
                            <label className="text-[10px] text-primary/50 block mb-1">Branch</label>
                            <input className="w-full bg-black border border-primary/30 p-1 text-xs" value={editedWorkspace.branch || ''} onChange={e => setEditedWorkspace({ ...editedWorkspace, branch: e.target.value })} placeholder="main" />
                          </div>
                          <div>
                            <label className="text-[10px] text-primary/50 block mb-1">Path</label>
                            <input className="w-full bg-black border border-primary/30 p-1 text-xs" value={editedWorkspace.path || ''} onChange={e => setEditedWorkspace({ ...editedWorkspace, path: e.target.value })} placeholder="/" />
                          </div>
                        </div>
                        <Button variant="default" size="sm" className="h-6 gap-1 text-[10px] bg-green-600 hover:bg-green-700 w-full" onClick={handleSaveContext}>
                          <Save className="h-3 w-3" /> Save Changes
                        </Button>
                      </div>
                    ) : (
                      <span className="font-mono text-sm">{task.workspaceContext?.repoId || task.to?.workspaceId || 'Not specified'}</span>
                    )}
                  </div>
                </div>

                {/* Required Capabilities */}
                <div className="shrink-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-primary/50 text-xs">Required Capabilities:</span>
                  </div>
                  {isEditingContext ? (
                    <div className="bg-black/30 p-2 border border-primary/20">
                      <div className="flex flex-wrap gap-1 mb-2">
                        {editedCapabilities.map(cap => (
                          <Badge key={cap} variant="outline" className="text-xs border-primary/40 gap-1 pr-1">
                            {cap}
                            <button onClick={() => setEditedCapabilities(editedCapabilities.filter(c => c !== cap))} className="hover:text-red-500"><X className="h-3 w-3" /></button>
                          </Badge>
                        ))}
                      </div>
                      <div className="flex gap-1">
                        <input className="flex-1 bg-black border border-primary/30 p-1 text-xs" value={newCapability} onChange={e => setNewCapability(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && newCapability.trim()) { setEditedCapabilities([...editedCapabilities, newCapability.trim()]); setNewCapability(''); } }} placeholder="Add capability..." />
                        <Button size="sm" variant="outline" className="h-6 w-6 p-0" onClick={() => { if (newCapability.trim()) { setEditedCapabilities([...editedCapabilities, newCapability.trim()]); setNewCapability(''); } }}><Plus className="h-3 w-3" /></Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {(task.to?.requiredCapabilities && task.to.requiredCapabilities.length > 0) ? (
                        task.to.requiredCapabilities.map(cap => (
                          <Badge key={cap} variant="outline" className="text-xs border-primary/40">{cap}</Badge>
                        ))
                      ) : (
                        <span className="text-primary/40 italic text-xs">No specific capabilities required</span>
                      )}
                    </div>
                  )}
                </div>

                {/* Dependencies */}
                {task.dependencies && task.dependencies.length > 0 && (
                  <div className="shrink-0">
                    <span className="text-primary/50 text-xs block mb-1">Dependencies:</span>
                    <div className="flex flex-wrap gap-1">
                      {task.dependencies.slice(0, 3).map((dep: string) => (
                        <Badge key={dep} variant="outline" className="text-xs font-mono border-primary/40">{dep}</Badge>
                      ))}
                      {task.dependencies.length > 3 && (
                        <Badge variant="outline" className="text-xs border-primary/40">+{task.dependencies.length - 3} more</Badge>
                      )}
                    </div>
                  </div>
                )}

                {/* Full Prompt - scrollable */}
                <div className="flex-1 flex flex-col min-h-[200px]">
                  <h3 className="text-sm font-bold text-primary/70 mb-1 shrink-0">FULL PROMPT</h3>
                  <pre className="whitespace-pre-wrap text-sm bg-black/30 p-4 border border-primary/20 flex-1 overflow-y-auto">{task.prompt}</pre>
                </div>
              </div>
            </TabsContent>

            {/* TIMELINE TAB - Interleaved chronological view */}
            <TabsContent value="timeline" className="m-0 p-4 h-full">
              <TimelineTab task={task} />
            </TabsContent>

            {/* REVIEW TAB */}
            <TabsContent value="review" className="m-0 p-4 h-full overflow-y-auto">
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-primary/70 mb-2">REVIEW STATUS</h3>
                  <div className="flex items-center gap-2 mb-4">
                    <Badge className={getStatusBadgeClass(task.status)}>{task.status}</Badge>
                    {task.assignedTo && <span className="text-xs text-primary/60">Assigned to: <span className="font-mono">{task.assignedTo}</span></span>}
                  </div>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-primary/70 mb-2">CODE CHANGES</h3>
                  <DiffViewer
                    taskId={task.id}
                    onAddComment={(filePath, lineNumber, content) => onAddReviewComment(task.id, filePath, lineNumber, content)}
                    onDiffLoaded={(stats, jump) => { setFileStats(stats); setJumpToFile(() => jump); }}
                  />
                </div>
              </div>
            </TabsContent>
          </div>
        </Tabs>

        {/* Drag Handle */}
        <div className={`w-1 bg-primary/20 hover:bg-primary/50 cursor-ew-resize flex-shrink-0 ${isDragging ? 'bg-primary' : ''}`} onMouseDown={() => setIsDragging(true)} />

        {/* Right Column: Message Thread */}
        <MessageThread task={task} width={messagesWidth} onSendComment={onSendComment} onPreviewImage={setPreviewImage} />
      </div>

      <ImagePreviewModal imageUrl={previewImage} onClose={() => setPreviewImage(null)} />

      {/* Unblock Modal */}
      {showUnblockModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
          <div className="bg-card border-2 border-orange-500 p-6 rounded-lg shadow-lg max-w-md w-full">
            <h3 className="text-lg font-bold text-orange-500 mb-4">Unblock Task</h3>
            <p className="text-sm text-primary/70 mb-4">
              Provide clarification or answer to help the agent proceed:
            </p>
            <textarea
              value={unblockReason}
              onChange={(e) => setUnblockReason(e.target.value)}
              placeholder="Enter reason for unblocking (required)..."
              className="w-full h-24 p-3 text-sm bg-black/30 border border-primary/30 text-foreground placeholder:text-primary/40 focus:outline-none focus:border-orange-500 resize-none"
              autoFocus
            />
            <div className="flex gap-3 mt-4 justify-end">
              <button
                onClick={() => { setShowUnblockModal(false); setUnblockReason(''); }}
                className="px-4 py-2 text-sm border border-primary/30 text-primary/70 hover:bg-primary/10"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (unblockReason.trim() && onUnblockTask) {
                    onUnblockTask(task.id, unblockReason.trim());
                    setShowUnblockModal(false);
                    setUnblockReason('');
                    onClose();
                  }
                }}
                disabled={!unblockReason.trim()}
                className="px-4 py-2 text-sm bg-orange-600 text-white hover:bg-orange-700 disabled:opacity-50"
              >
                Unblock Task
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal (Request Changes) */}
      {showRejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
          <div className="bg-card border-2 border-purple-500 p-6 rounded-lg shadow-lg max-w-md w-full">
            <h3 className="text-lg font-bold text-purple-500 mb-4">REQUEST CHANGES</h3>
            <p className="text-sm text-primary/70 mb-4">
              Provide feedback on what needs to be fixed (optional if review comments exist).
            </p>
            <textarea
              value={rejectFeedback}
              onChange={(e) => setRejectFeedback(e.target.value)}
              placeholder="What's wrong? What needs to be fixed? (optional)..."
              className="w-full h-32 p-3 text-sm bg-black/30 border border-primary/30 text-foreground placeholder:text-primary/40 focus:outline-none focus:border-purple-500 resize-none"
              autoFocus
            />
            <div className="flex gap-3 mt-4 justify-end">
              <button
                onClick={() => { setShowRejectModal(false); setRejectFeedback(''); }}
                className="px-4 py-2 text-sm border border-primary/30 text-primary/70 hover:bg-primary/10 uppercase"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onRejectTask(task.id, rejectFeedback.trim() || 'Changes requested');
                  setShowRejectModal(false);
                  setRejectFeedback('');
                  onClose();
                }}
                className="px-4 py-2 text-sm bg-purple-600 text-white hover:bg-purple-700 uppercase"
              >
                REQUEST CHANGES
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
