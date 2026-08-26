import { useState, useMemo, useEffect } from 'react';
import { MessageCircle, Hash, Plus, Search, MessageSquare, ArrowLeft } from 'lucide-react';
import useAuthStore from '../../store/authStore';
import useChatStore from '../../store/chatStore';
import ChatWindow from './ChatWindow';
import ConversationItem from './ConversationItem';
import { SkeletonConversationItem } from '../common/Skeleton';
import ConfirmDialog from '../common/ConfirmDialog';
import { deleteConversation as deleteConversationApi } from '../../api/conversation.api';
import useNotificationStore from '../../store/notificationStore';

export default function ChatsView({ onOpenMobileSidebar, onCreateGroup }) {
  const { user } = useAuthStore();
  const {
    conversations,
    activeConversationId, setActiveConversation,
    removeConversation, unreadCounts,
  } = useChatStore();
  const { addToast } = useNotificationStore();

  const [chatSubTab, setChatSubTab] = useState('direct');
  const [query, setQuery] = useState('');
  const [convToDelete, setConvToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isLoading] = useState(false);
  // Mobile: false = list pane visible, true = chat pane visible
  const [mobileChatOpen, setMobileChatOpen] = useState(false);

  // Sync tab with active conversation type dynamically
  useEffect(() => {
    if (activeConversationId) {
      const activeConv = conversations.find(c => c._id === activeConversationId);
      if (activeConv) {
        setChatSubTab(activeConv.type); // 'direct' or 'group'
      }
    }
  }, [activeConversationId, conversations]);

  const q = query.toLowerCase().trim();

  const directConvs = useMemo(() => conversations.filter((c) => c.type === 'direct'), [conversations]);
  const groupConvs = useMemo(() => conversations.filter((c) => c.type === 'group'), [conversations]);

  const directUnreadCount = directConvs.reduce((acc, c) => acc + (unreadCounts[c._id] || 0), 0);
  const groupUnreadCount = groupConvs.reduce((acc, c) => acc + (unreadCounts[c._id] || 0), 0);

  const displayedDirectConvs = useMemo(() => {
    if (!q) return directConvs;
    return directConvs.filter((c) => c.members?.some((m) => m.name?.toLowerCase().includes(q)));
  }, [directConvs, q]);

  const displayedGroupConvs = useMemo(() => {
    if (!q) return groupConvs;
    return groupConvs.filter((c) => c.name?.toLowerCase().includes(q));
  }, [groupConvs, q]);

  const handleSelectConversation = (convId) => {
    setActiveConversation(convId);
    setMobileChatOpen(true);
  };

  const handleDeleteConversation = async () => {
    if (!convToDelete) return;
    setIsDeleting(true);
    try {
      await deleteConversationApi(convToDelete._id);
      removeConversation(convToDelete._id);
      setConvToDelete(null);
      setMobileChatOpen(false);
      addToast({
        title: 'Conversation Deleted',
        description: 'The conversation was permanently removed.',
        type: 'message',
        duration: 3000,
      });
    } catch (err) {
      console.error('Failed to delete conversation:', err);
      alert(err.response?.data?.message || 'Failed to delete conversation');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* ── DESKTOP: Side-by-side (md+) ── */}
      <div className="hidden md:flex h-full w-full overflow-hidden">
        <ConvListPanel
          chatSubTab={chatSubTab} setChatSubTab={setChatSubTab}
          query={query} setQuery={setQuery} isLoading={isLoading}
          displayedDirectConvs={displayedDirectConvs} displayedGroupConvs={displayedGroupConvs}
          directUnreadCount={directUnreadCount} groupUnreadCount={groupUnreadCount}
          activeConversationId={activeConversationId} unreadCounts={unreadCounts}
          onSelectConv={(id) => setActiveConversation(id)}
          onDeleteConv={(c) => setConvToDelete(c)}
          onCreateGroup={onCreateGroup} userRole={user?.role}
        />
        <div className="flex-1 h-full min-w-0">
          <ChatWindow onOpenMobileSidebar={onOpenMobileSidebar} />
        </div>
      </div>

      {/* ── MOBILE: Panel switcher (below md) ── */}
      <div className="flex md:hidden h-full w-full overflow-hidden">
        {!mobileChatOpen ? (
          <ConvListPanel
            chatSubTab={chatSubTab} setChatSubTab={setChatSubTab}
            query={query} setQuery={setQuery} isLoading={isLoading}
            displayedDirectConvs={displayedDirectConvs} displayedGroupConvs={displayedGroupConvs}
            directUnreadCount={directUnreadCount} groupUnreadCount={groupUnreadCount}
            activeConversationId={activeConversationId} unreadCounts={unreadCounts}
            onSelectConv={handleSelectConversation}
            onDeleteConv={(c) => setConvToDelete(c)}
            onCreateGroup={onCreateGroup} userRole={user?.role} isMobile
          />
        ) : (
          <div className="flex flex-col h-full w-full">
            <div className="flex items-center px-3 py-2.5 bg-white border-b border-slate-200 shrink-0 shadow-xs">
              <button
                type="button"
                onClick={() => setMobileChatOpen(false)}
                className="flex items-center gap-2 text-teal-600 font-bold text-sm px-1 cursor-pointer"
              >
                <ArrowLeft size={18} />
                <span>Back</span>
              </button>
            </div>
            <div className="flex-1 min-h-0">
              <ChatWindow onOpenMobileSidebar={onOpenMobileSidebar} />
            </div>
          </div>
        )}
      </div>

      {/* Delete Conversation Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(convToDelete)}
        onClose={() => setConvToDelete(null)}
        onConfirm={handleDeleteConversation}
        title="Delete Conversation"
        message={`Are you sure you want to delete "${convToDelete?.name || 'this conversation'}"? All message history will be permanently deleted.`}
        confirmLabel="Delete Chat"
        danger
        isLoading={isDeleting}
      />
    </div>
  );
}

function ConvListPanel({
  chatSubTab, setChatSubTab, query, setQuery, isLoading,
  displayedDirectConvs, displayedGroupConvs,
  directUnreadCount, groupUnreadCount,
  activeConversationId, unreadCounts,
  onSelectConv, onDeleteConv, onCreateGroup, userRole,
  isMobile = false,
}) {
  return (
    <div className={`flex flex-col bg-white border-r border-slate-200 h-full ${isMobile ? 'w-full' : 'w-80 lg:w-88 flex-shrink-0'}`}>
      <div className="flex items-center justify-between px-3 py-3 border-b border-slate-100 bg-slate-50/70 shrink-0">
        <div className="flex items-center gap-1.5 flex-1">
          <button
            type="button"
            onClick={() => setChatSubTab('direct')}
            className={['flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer', chatSubTab === 'direct' ? 'bg-teal-600 text-white shadow-2xs' : 'text-slate-600 hover:bg-slate-200/80'].join(' ')}
          >
            <MessageCircle size={13} />
            <span>Chats</span>
            {directUnreadCount > 0 && <span className={['font-extrabold text-2xs px-1.5 rounded-full', chatSubTab === 'direct' ? 'bg-white text-teal-700' : 'bg-red-500 text-white'].join(' ')}>{directUnreadCount}</span>}
          </button>
          <button
            type="button"
            onClick={() => setChatSubTab('group')}
            className={['flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer', chatSubTab === 'group' ? 'bg-teal-600 text-white shadow-2xs' : 'text-slate-600 hover:bg-slate-200/80'].join(' ')}
          >
            <Hash size={13} />
            <span>Groups</span>
            {groupUnreadCount > 0 && <span className={['font-extrabold text-2xs px-1.5 rounded-full', chatSubTab === 'group' ? 'bg-white text-teal-700' : 'bg-red-500 text-white'].join(' ')}>{groupUnreadCount}</span>}
          </button>
        </div>
        {userRole === 'Admin' && chatSubTab === 'group' && (
          <button type="button" onClick={onCreateGroup} className="ml-2 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 text-2xs font-bold border border-teal-200 cursor-pointer">
            <Plus size={12} /><span>New</span>
          </button>
        )}
      </div>
      <div className="px-3 py-2 border-b border-slate-100 shrink-0">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={chatSubTab === 'direct' ? 'Search direct chats...' : 'Search groups...'} className="w-full bg-slate-100 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 placeholder-slate-400 border border-slate-200 focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 outline-none transition" />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto min-h-0 py-1">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <SkeletonConversationItem key={i} />)
        ) : chatSubTab === 'direct' ? (
          displayedDirectConvs.length === 0 ? (
            <EmptyState icon={MessageSquare} text="No direct chats yet" sub="Click Users above to start a conversation." />
          ) : (
            displayedDirectConvs.map((conv) => (
              <ConversationItem key={conv._id} conversation={conv} isActive={conv._id === activeConversationId} unread={unreadCounts[conv._id] || 0} onClick={() => onSelectConv(conv._id)} onDelete={onDeleteConv} />
            ))
          )
        ) : displayedGroupConvs.length === 0 ? (
          <EmptyState icon={Hash} text="No group channels found" sub={userRole === 'Admin' ? 'Click "+ New" to create one.' : 'You will appear here when added by Admin.'} />
        ) : (
          displayedGroupConvs.map((conv) => (
            <ConversationItem key={conv._id} conversation={conv} isActive={conv._id === activeConversationId} unread={unreadCounts[conv._id] || 0} onClick={() => onSelectConv(conv._id)} onDelete={onDeleteConv} />
          ))
        )}
      </div>
    </div>
  );
}

function EmptyState({ icon: Icon, text, sub }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-12 px-5 text-center select-none">
      <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-1"><Icon size={20} strokeWidth={1.75} /></div>
      <p className="text-xs font-bold text-slate-700">{text}</p>
      {sub && <p className="text-2xs text-slate-400 max-w-[200px] leading-relaxed">{sub}</p>}
    </div>
  );
}
