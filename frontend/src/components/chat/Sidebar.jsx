import { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MessageSquare, Users, LogOut, Plus, ShieldCheck,
  Search, Hash, Trash2, X, MessageCircle,
} from 'lucide-react';
import useAuthStore from '../../store/authStore';
import useChatStore from '../../store/chatStore';
import useNotificationStore from '../../store/notificationStore';
import { getConversations, getOrCreateDirect, deleteConversation as deleteConversationApi } from '../../api/conversation.api';
import { getWorkspaceUsers } from '../../api/user.api';
import { logout as logoutApi } from '../../api/auth.api';
import { rejoinConversations } from '../../hooks/useSocket';
import ConversationItem from './ConversationItem';
import { SkeletonConversationItem } from '../common/Skeleton';
import Avatar from '../common/Avatar';
import ProfileModal from '../common/ProfileModal';
import ConfirmDialog from '../common/ConfirmDialog';

export default function Sidebar({
  isOpen = true,
  onClose,
  currentView = 'chat', // 'chat' | 'users'
  onSelectView,        // (view) => void
  onCreateGroup,
  onCreateEmployee,
}) {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const {
    conversations, setConversations, setUsers, users,
    activeConversationId, setActiveConversation,
    upsertConversation, removeConversation, unreadCounts,
  } = useChatStore();

  const { addToast } = useNotificationStore();

  // Sub-tab inside Chat & Group: 'direct' (Chats default) vs 'group' (Groups)
  const [chatSubTab, setChatSubTab] = useState('direct'); // 'direct' (Chats default) | 'group' (Groups)
  const [isLoading, setIsLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [showProfile, setShowProfile] = useState(false);
  const [convToDelete, setConvToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // ── Load initial data ────────────────────────────────
  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [convRes, userRes] = await Promise.all([getConversations(), getWorkspaceUsers()]);
      setConversations(convRes.data.data);
      setUsers(userRes.data.data);
    } catch (err) {
      console.error('Failed to load data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // ── Open direct chat with a user ─────────────────────
  const openDirectChat = useCallback(async (targetUserId) => {
    try {
      const res = await getOrCreateDirect(targetUserId);
      const conv = res.data.data;
      upsertConversation(conv);
      setActiveConversation(conv._id);
      rejoinConversations();
      onSelectView('chat');
      setChatSubTab('direct');
      onClose?.();
    } catch (err) {
      console.error('Failed to open chat:', err);
      alert(err.response?.data?.message || 'Could not start direct chat');
    }
  }, [onSelectView, onClose]);

  // ── Delete Conversation ──────────────────────────────
  const handleDeleteConversation = async () => {
    if (!convToDelete) return;
    setIsDeleting(true);
    try {
      await deleteConversationApi(convToDelete._id);
      removeConversation(convToDelete._id);
      setConvToDelete(null);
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

  const handleLogout = async () => {
    await logoutApi().catch(() => {});
    logout();
    navigate('/login');
  };

  const q = query.toLowerCase().trim();

  // ── Unread Counts Calculations ───────────────────────
  const directConvs = useMemo(() => {
    return conversations.filter((c) => c.type === 'direct');
  }, [conversations]);

  const groupConvs = useMemo(() => {
    return conversations.filter((c) => c.type === 'group');
  }, [conversations]);

  const directUnreadCount = directConvs.reduce((acc, c) => acc + (unreadCounts[c._id] || 0), 0);
  const groupUnreadCount = groupConvs.reduce((acc, c) => acc + (unreadCounts[c._id] || 0), 0);
  const totalUnread = directUnreadCount + groupUnreadCount;

  // Filtered lists by search query
  const displayedDirectConvs = useMemo(() => {
    if (!q) return directConvs;
    return directConvs.filter((c) => c.members?.some((m) => m.name?.toLowerCase().includes(q)));
  }, [directConvs, q]);

  const displayedGroupConvs = useMemo(() => {
    if (!q) return groupConvs;
    return groupConvs.filter((c) => c.name?.toLowerCase().includes(q));
  }, [groupConvs, q]);

  const filteredUsers = useMemo(() => {
    const myId = (user?._id || user?.id || '').toString();
    return users
      .filter((u) => {
        const uId = (u._id || u.id || '').toString();
        return uId !== myId;
      })
      .filter((u) => !q || u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q));
  }, [users, user, q]);

  return (
    <>
      <aside
        className={[
          'flex flex-col w-20 flex-shrink-0 bg-white border-r border-slate-200 h-full select-none shadow-xs z-30 transition-all duration-200 items-center py-4',
          isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0',
          'fixed md:static inset-y-0 left-0',
        ].join(' ')}
      >
        {/* ── BRAND LOGO ────────────────────── */}
        <div className="flex flex-col items-center gap-1.5 mb-8">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-white shadow-xs ring-1 ring-teal-100">
            <img src="/logo.png" alt="Deft Connect Logo" className="w-6 h-6 object-contain" />
          </div>
          <span className="text-[10px] font-extrabold text-teal-800 tracking-wide text-center leading-tight">
            Deft<br />Connect
          </span>
        </div>

        {/* ── NAVIGATION BUTTONS ────────────────────── */}
        <nav className="flex flex-col items-center gap-4 w-full">
          {/* OPTION 1: Users */}
          <button
            type="button"
            onClick={() => onSelectView('users')}
            className={[
              'flex flex-col items-center justify-center gap-1 p-2 rounded-xl text-xs font-bold transition-all cursor-pointer select-none w-16 h-16',
              currentView === 'users'
                ? 'bg-teal-50 text-teal-700 border border-teal-200/90 shadow-2xs'
                : 'text-slate-500 hover:bg-slate-100/80 hover:text-slate-700 border border-transparent',
            ].join(' ')}
            title="Users"
          >
            <Users size={24} />
            <span className="text-[10px]">Users</span>
          </button>

          {/* OPTION 2: Chat & Group */}
          <button
            type="button"
            onClick={() => onSelectView('chat')}
            className={[
              'flex flex-col items-center justify-center gap-1 p-2 rounded-xl text-xs font-bold transition-all cursor-pointer select-none w-16 h-16 relative',
              currentView === 'chat'
                ? 'bg-teal-50 text-teal-700 border border-teal-200/90 shadow-2xs'
                : 'text-slate-500 hover:bg-slate-100/80 hover:text-slate-700 border border-transparent',
            ].join(' ')}
            title="Chat & Group"
          >
            <MessageSquare size={24} />
            <span className="text-[10px]">Chats</span>
            {totalUnread > 0 && (
              <span className="absolute top-1 right-1 w-3 h-3 bg-red-500 rounded-full border-2 border-white"></span>
            )}
          </button>
        </nav>

      </aside>

      {/* Backdrop for mobile drawer */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-20 md:hidden animate-fade-in backdrop-blur-xs"
          onClick={onClose}
        />
      )}
    </>
  );
}

function EmptyState({ icon: Icon, text, sub }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-12 px-5 text-center select-none">
      <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-1">
        <Icon size={20} strokeWidth={1.75} />
      </div>
      <p className="text-xs font-bold text-slate-700">{text}</p>
      {sub && <p className="text-2xs text-slate-400 max-w-[200px] leading-relaxed">{sub}</p>}
    </div>
  );
}
