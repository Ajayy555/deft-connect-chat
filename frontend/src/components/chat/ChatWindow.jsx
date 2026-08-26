import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import {
  Users, MessageSquare, ArrowDown, Sparkles, Shield,
  Trash2, Info, Menu, RefreshCw, LogOut,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { logout as logoutApi } from '../../api/auth.api';
import useAuthStore from '../../store/authStore';
import useChatStore from '../../store/chatStore';
import useNotificationStore from '../../store/notificationStore';
import { getMessages } from '../../api/message.api';
import { deleteConversation as deleteConversationApi, markConversationSeen } from '../../api/conversation.api';
import MessageBubble from './MessageBubble';
import MessageInput from './MessageInput';
import TypingIndicator from './TypingIndicator';
import { SkeletonMessage } from '../common/Skeleton';
import Avatar from '../common/Avatar';
import ConfirmDialog from '../common/ConfirmDialog';
import Header from '../common/Header';
import ProfileModal from '../common/ProfileModal';
import ManageMembersModal from '../admin/ManageMembersModal';
import { getSocket } from '../../hooks/useSocket';

const formatMessageDate = (dateStr) => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const now = new Date();

  if (date.toDateString() === now.toDateString()) return 'Today';

  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';

  return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
};

export default function ChatWindow({ onOpenMobileSidebar }) {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const {
    activeConversationId,
    conversations,
    messages,
    hasMore,
    typingUsers,
    setMessages,
    prependMessages,
    removeConversation,
  } = useChatStore();

  const { addToast } = useNotificationStore();

  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showManageMembers, setShowManageMembers] = useState(false);

  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const handleLogout = () => {
    setShowLogoutConfirm(true);
  };

  const confirmLogout = async () => {
    await logoutApi().catch(() => {});
    logout();
    navigate('/login');
  };

  const bottomRef = useRef(null);
  const scrollContainerRef = useRef(null);

  const conversation = conversations.find((c) => c._id === activeConversationId);
  const msgs = messages[activeConversationId] || [];
  const typing = typingUsers[activeConversationId] || new Set();

  const displayName = useMemo(() => {
    if (!conversation) return '';
    if (conversation.type === 'group') return conversation.name;
    const other = conversation.members?.find((m) => {
      const memId = (m?._id || m?.id || m).toString();
      const myId = (user?._id || user?.id || '').toString();
      return memId !== myId;
    });
    return other?.name || 'Direct Chat';
  }, [conversation, user]);

  const otherUser = useMemo(() => {
    if (conversation?.type !== 'direct') return null;
    return conversation.members?.find((m) => {
      const memId = (m?._id || m?.id || m).toString();
      const myId = (user?._id || user?.id || '').toString();
      return memId !== myId;
    });
  }, [conversation, user]);

  // Load initial messages and mark conversation as read
  useEffect(() => {
    if (!activeConversationId) return;

    const load = async () => {
      setIsLoading(true);
      try {
        const res = await getMessages(activeConversationId);
        const { messages: fetched, hasMore: more } = res.data.data;
        setMessages(activeConversationId, fetched, more);
        setTimeout(() => {
          bottomRef.current?.scrollIntoView({ behavior: 'auto' });
        }, 50);
      } catch (err) {
        console.error('Failed to load messages:', err);
      } finally {
        setIsLoading(false);
      }
    };

    load();

    // Mark all as seen via REST and Socket
    markConversationSeen(activeConversationId).catch(() => {});
    const socket = getSocket();
    if (socket && socket.connected) {
      socket.emit('join_conversations');
      socket.emit('mark_conversation_seen', { conversationId: activeConversationId });
    }
  }, [activeConversationId]);

  // Auto-scroll on new message and mark seen
  useEffect(() => {
    if (msgs.length === 0 || !activeConversationId) return;
    const container = scrollContainerRef.current;
    if (!container) return;

    const isNearBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight < 180;

    const last = msgs[msgs.length - 1];
    const lastSenderId = (last?.senderId?._id || last?.senderId?.id || last?.senderId || '').toString();
    const myId = (user?._id || user?.id || '').toString();

    if (lastSenderId === myId || isNearBottom) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }

    if (lastSenderId !== myId) {
      markConversationSeen(activeConversationId).catch(() => {});
      const socket = getSocket();
      socket?.emit('mark_conversation_seen', { conversationId: activeConversationId });
    }
  }, [msgs.length, activeConversationId]);

  const handleScroll = () => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const isNearBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight < 120;
    setShowScrollBottom(!isNearBottom);

    // Auto trigger older messages if scrolled near top
    if (container.scrollTop <= 15 && hasMore[activeConversationId] && !isFetchingMore && !isLoading) {
      loadOlderMessages();
    }
  };

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Seamless older messages loading
  const loadOlderMessages = async () => {
    if (isFetchingMore || !hasMore[activeConversationId] || msgs.length === 0) return;
    const oldest = msgs[0];
    if (!oldest?.createdAt) return;

    setIsFetchingMore(true);
    const container = scrollContainerRef.current;
    const prevScrollHeight = container?.scrollHeight || 0;
    const prevScrollTop = container?.scrollTop || 0;

    try {
      const res = await getMessages(activeConversationId, oldest.createdAt);
      const { messages: older, hasMore: more } = res.data.data;
      prependMessages(activeConversationId, older, more);

      // Lock scroll position so screen doesn't jump
      setTimeout(() => {
        if (container) {
          const newScrollHeight = container.scrollHeight;
          container.scrollTop = newScrollHeight - prevScrollHeight + prevScrollTop;
        }
      }, 30);
    } catch (err) {
      console.error('Failed to load older messages:', err);
    } finally {
      setIsFetchingMore(false);
    }
  };

  // Delete current active conversation
  const handleDeleteChat = async () => {
    if (!activeConversationId) return;
    setIsDeleting(true);
    try {
      await deleteConversationApi(activeConversationId);
      removeConversation(activeConversationId);
      setShowDeleteConfirm(false);
      addToast({
        title: 'Chat Deleted',
        description: 'Conversation was successfully deleted.',
        type: 'message',
      });
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || 'Failed to delete conversation');
    } finally {
      setIsDeleting(false);
    }
  };

  const groupedMessages = useMemo(() => {
    const groups = [];
    let lastDate = null;

    msgs.forEach((msg) => {
      const dateStr = formatMessageDate(msg.createdAt);
      if (dateStr !== lastDate) {
        groups.push({ type: 'date', date: dateStr, key: `date-${dateStr}-${msg._id}` });
        lastDate = dateStr;
      }
      groups.push({ type: 'msg', message: msg, key: msg._id });
    });

    return groups;
  }, [msgs]);

  // ── EMPTY SELECTION SCREEN ──────────────────────
  if (!activeConversationId) {
    return (
      <div className="flex-1 flex flex-col min-w-0 bg-slate-50 h-full relative">
        <Header
          onOpenMobileSidebar={onOpenMobileSidebar}
          onLogout={handleLogout}
          onShowProfile={() => setShowProfile(true)}
          leftContent={
            <div className="absolute left-1/2 -translate-x-1/2 md:static md:translate-x-0">
              <span className="text-xs font-bold text-slate-700">Deft Connect Messages</span>
            </div>
          }
        />

        <div className="flex-1 flex flex-col items-center justify-center p-6 bg-slate-50 text-slate-500 select-none">
          <div className="w-16 h-16 rounded-2xl bg-white border border-slate-200 flex items-center justify-center shadow-sm mb-4">
            <MessageSquare size={28} className="text-teal-600" />
          </div>
          <h3 className="text-base font-bold text-slate-800">Select a Conversation</h3>
          <p className="text-sm text-slate-500 mt-1 max-w-xs text-center">
            Choose a conversation from the sidebar or click Users to start messaging colleagues.
          </p>
        </div>
      </div>
    );
  }

  const canDelete =
    conversation?.type === 'direct' ||
    user?.role === 'Admin' ||
    conversation?.createdBy === user?._id;

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-slate-50 h-full relative">
      {/* ── HEADER ────────────────────────────────── */}
      <Header
        onOpenMobileSidebar={onOpenMobileSidebar}
        onLogout={handleLogout}
        onShowProfile={() => setShowProfile(true)}
        leftContent={
          <div className="flex items-center gap-3 min-w-0">
            {conversation?.type === 'group' ? (
              <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-teal-600 to-emerald-500 flex items-center justify-center text-white text-xs font-bold shadow-xs flex-shrink-0">
                <Users size={16} />
              </div>
            ) : (
              <Avatar user={otherUser} size="sm" showOnline />
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-extrabold text-slate-900 truncate leading-tight">
                  {displayName}
                </h2>
                <span
                  className={`text-2xs font-bold px-1.5 py-0.2 rounded-md ${
                    conversation?.type === 'group'
                      ? 'bg-teal-50 text-teal-800 border border-teal-200'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {conversation?.type === 'group' ? 'Group' : 'Direct'}
                </span>
              </div>

              <div className="flex items-center gap-1.5 mt-0.5">
                {conversation?.type === 'group' ? (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-2xs text-slate-500 font-medium">
                    {conversation.members?.length || 0} team members
                  </span>
                  {user?.role === 'Admin' && (
                    <>
                      <span className="text-slate-300 text-3xs select-none">•</span>
                      <button
                        type="button"
                        onClick={() => setShowManageMembers(true)}
                        className="text-2xs font-bold text-teal-600 hover:text-teal-700 hover:underline cursor-pointer transition-colors"
                      >
                        Manage Members
                      </button>
                    </>
                  )}
                </div>
                ) : otherUser?.isOnline ? (
                  <span className="text-2xs font-semibold text-emerald-600 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Online now
                  </span>
                ) : (
                  <span className="text-2xs text-slate-400 font-medium">
                    {otherUser?.role || 'Team Member'}
                  </span>
                )}
              </div>
            </div>
          </div>
        }
      />

      {/* ── MESSAGES CONTAINER ────────────────────── */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-4 py-4 space-y-1"
      >
        {/* Older Messages Loader Banner */}
        {hasMore[activeConversationId] && (
          <div className="flex justify-center py-2 select-none">
            <button
              type="button"
              onClick={loadOlderMessages}
              disabled={isFetchingMore}
              className="bg-white hover:bg-slate-50 px-3.5 py-1.5 rounded-full text-xs font-bold text-teal-700 shadow-2xs border border-slate-200 flex items-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
            >
              {isFetchingMore ? (
                <RefreshCw size={13} className="animate-spin text-teal-600" />
              ) : (
                <ArrowDown size={13} className="rotate-180 text-teal-600" />
              )}
              <span>{isFetchingMore ? 'Loading messages…' : 'Load Older Messages'}</span>
            </button>
          </div>
        )}

        {/* Start of conversation indicator */}
        {!hasMore[activeConversationId] && msgs.length > 0 && (
          <div className="flex justify-center my-3 select-none">
            <span className="text-2xs text-slate-400 font-medium bg-slate-200/60 px-3 py-1 rounded-full">
              Beginning of message history
            </span>
          </div>
        )}

        {/* Skeleton loading on initial click */}
        {isLoading ? (
          <div className="space-y-3 py-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonMessage key={i} isSent={i % 2 === 1} />
            ))}
          </div>
        ) : msgs.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-2 text-slate-400 select-none py-16">
            <div className="w-12 h-12 rounded-full bg-teal-50 text-teal-600 flex items-center justify-center mb-1">
              <Sparkles size={20} />
            </div>
            <p className="text-sm font-semibold text-slate-700">No messages here yet</p>
            <p className="text-xs text-slate-500">Send a message to start collaborating!</p>
          </div>
        ) : (
          groupedMessages.map((item) => {
            if (item.type === 'date') {
              return (
                <div key={item.key} className="flex justify-center my-3 select-none">
                  <span className="text-2xs font-bold text-slate-500 bg-white/90 border border-slate-200/90 shadow-2xs px-3 py-1 rounded-full">
                    {item.date}
                  </span>
                </div>
              );
            }

            return (
              <MessageBubble
                key={item.key}
                message={item.message}
                showAvatar={conversation?.type === 'group'}
              />
            );
          })
        )}

        {/* Live typing indicator */}
        {typing.size > 0 && (
          <TypingIndicator
            conversationId={activeConversationId}
            users={useChatStore.getState().users}
            typingUserIds={[...typing]}
          />
        )}

        {/* Scroll anchor */}
        <div ref={bottomRef} className="h-1" />
      </div>

      {/* Floating Scroll to Bottom Button */}
      {showScrollBottom && (
        <button
          type="button"
          onClick={scrollToBottom}
          className="absolute bottom-20 right-6 p-2 rounded-full bg-white text-slate-700 shadow-md border border-slate-200 hover:bg-slate-50 hover:text-teal-600 transition-all duration-150 active:scale-95 cursor-pointer z-20 flex items-center gap-1 text-xs font-semibold"
          title="Jump to latest messages"
        >
          <ArrowDown size={15} />
        </button>
      )}

      {/* ── MESSAGE INPUT BOX ─────────────────────── */}
      <MessageInput conversationId={activeConversationId} />

      {/* Delete Chat Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleDeleteChat}
        title="Delete Conversation"
        message={`Are you sure you want to delete "${displayName}"? All message history will be permanently deleted.`}
        confirmLabel="Delete Chat"
        danger
        isLoading={isDeleting}
      />
      
      {/* Logout Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={confirmLogout}
        title="Confirm Sign Out"
        message="Are you sure you want to sign out of your account?"
        confirmLabel="Sign Out"
        danger
      />
      
      {/* Profile Settings Modal */}
      <ProfileModal isOpen={showProfile} onClose={() => setShowProfile(false)} />

      {/* Manage Members Modal */}
      <ManageMembersModal
        isOpen={showManageMembers}
        onClose={() => setShowManageMembers(false)}
        conversation={conversation}
      />
    </div>
  );
}
