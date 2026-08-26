import { useState, useMemo } from 'react';
import {
  Users, UserCheck, ShieldCheck, Plus, Search, MessageSquare,
  Trash2, Mail, Circle, Filter, ArrowRight, LogOut,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { logout as logoutApi } from '../../api/auth.api';
import useAuthStore from '../../store/authStore';
import useChatStore from '../../store/chatStore';
import useNotificationStore from '../../store/notificationStore';
import Avatar from '../common/Avatar';
import ConfirmDialog from '../common/ConfirmDialog';
import { deleteUser as deleteUserApi, getWorkspaceUsers } from '../../api/user.api';
import { getOrCreateDirect } from '../../api/conversation.api';
import { rejoinConversations } from '../../hooks/useSocket';
import Header from '../common/Header';
import ProfileModal from '../common/ProfileModal';

export default function UsersView({ onOpenChat, onAddEmployee, onOpenMobileSidebar }) {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const { users, setUsers, upsertConversation, setActiveConversation } = useChatStore();
  const { addToast } = useNotificationStore();

  const [query, setQuery] = useState('');
  const [filterRole, setFilterRole] = useState('all'); // 'all' | 'online' | 'admin' | 'employee'
  const [userToDelete, setUserToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const handleLogout = () => {
    setShowLogoutConfirm(true);
  };

  const confirmLogout = async () => {
    await logoutApi().catch(() => {});
    logout();
    navigate('/login');
  };

  const myId = (user?._id || user?.id || '').toString();

  // Filtered Users List
  const filteredUsers = useMemo(() => {
    const q = query.toLowerCase().trim();
    return users
      .filter((u) => {
        const uId = (u._id || u.id || '').toString();
        return uId !== myId;
      })
      .filter((u) => {
        if (filterRole === 'online') return u.isOnline;
        if (filterRole === 'admin') return u.role === 'Admin';
        if (filterRole === 'employee') return u.role === 'Employee';
        return true;
      })
      .filter((u) => {
        if (!q) return true;
        return u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q);
      });
  }, [users, myId, filterRole, query]);

  // Start 1:1 direct chat with a user
  const handleStartChat = async (targetUserId) => {
    try {
      const res = await getOrCreateDirect(targetUserId);
      const conv = res.data.data;
      upsertConversation(conv);
      setActiveConversation(conv._id);
      rejoinConversations();
      onOpenChat(conv._id); // switch main view to 'chat'
    } catch (err) {
      console.error('Failed to open direct chat:', err);
      alert(err.response?.data?.message || 'Could not start direct chat');
    }
  };

  // Delete User (Admin Only)
  const handleDeleteUser = async () => {
    if (!userToDelete) return;
    setIsDeleting(true);
    try {
      await deleteUserApi(userToDelete._id);
      setUserToDelete(null);
      const res = await getWorkspaceUsers();
      setUsers(res.data.data);
      addToast({
        title: 'User Removed',
        description: `${userToDelete.name} was removed from the system.`,
        type: 'message',
        duration: 3000,
      });
    } catch (err) {
      console.error('Failed to delete user:', err);
      alert(err.response?.data?.message || 'Failed to delete user');
    } finally {
      setIsDeleting(false);
    }
  };

  const onlineCount = users.filter((u) => u.isOnline).length;
  const adminCount = users.filter((u) => u.role === 'Admin').length;

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-slate-50 h-full overflow-hidden">
      <Header
        onOpenMobileSidebar={onOpenMobileSidebar}
        onLogout={handleLogout}
        onShowProfile={() => setShowProfile(true)}
        leftContent={
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center text-teal-700 shadow-2xs">
              <Users size={20} />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-slate-900 leading-tight">
                Users Directory
              </h1>
              <p className="text-2xs text-slate-500 font-medium">
                {users.length} Total Members • {onlineCount} Online
              </p>
            </div>
          </div>
        }
      />

      {/* ── STATS & SEARCH BAR ───────────────────────── */}
      <div className="px-3 sm:px-6 pb-2 pt-3 sm:pt-4 space-y-2 max-w-6xl w-full mx-auto shrink-0">
        {/* Quick Stats Cards */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 flex items-center gap-2 sm:gap-3.5 shadow-2xs">
            <div className="hidden sm:flex w-10 h-10 rounded-xl bg-teal-50 border border-teal-200/70 items-center justify-center text-teal-700">
              <Users size={18} />
            </div>
            <div>
              <p className="text-2xs text-slate-400 font-bold uppercase tracking-wider">Total</p>
              <p className="text-base sm:text-lg font-extrabold text-slate-900 tabular-nums">{users.length}</p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 flex items-center gap-2 sm:gap-3.5 shadow-2xs">
            <div className="hidden sm:flex w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/70 items-center justify-center text-emerald-700">
              <Circle size={14} className="fill-current text-emerald-500" />
            </div>
            <div>
              <p className="text-2xs text-slate-400 font-bold uppercase tracking-wider">Online</p>
              <p className="text-base sm:text-lg font-extrabold text-emerald-700 tabular-nums">{onlineCount}</p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 flex items-center gap-2 sm:gap-3.5 shadow-2xs">
            <div className="hidden sm:flex w-10 h-10 rounded-xl bg-amber-50 border border-amber-200/70 items-center justify-center text-amber-700">
              <ShieldCheck size={18} />
            </div>
            <div>
              <p className="text-2xs text-slate-400 font-bold uppercase tracking-wider">Admins</p>
              <p className="text-base sm:text-lg font-extrabold text-amber-800 tabular-nums">{adminCount}</p>
            </div>
          </div>
          
          {/* Admin Action: Add Employee Button in Users View */}
          {user?.role === 'Admin' && (
            <div
              onClick={onAddEmployee}
              className="col-span-3 bg-teal-600 hover:bg-teal-700 text-white rounded-2xl p-3 flex items-center justify-center gap-2 shadow-2xs cursor-pointer transition-colors active:scale-95"
              id="usersview-add-employee-btn"
            >
              <Plus size={18} />
              <span className="font-bold text-sm">Add Employee</span>
            </div>
          )}
        </div>

        {/* Filter / Search Bar */}
        <div className="flex flex-col gap-2 bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="relative w-full">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or email..."
              className="w-full bg-slate-100 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 placeholder-slate-400 border border-slate-200 focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 outline-none transition"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {['all', 'online', 'admin', 'employee'].map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => setFilterRole(role)}
                className={[
                  'px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition-all cursor-pointer',
                  filterRole === role
                    ? 'bg-teal-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70',
                ].join(' ')}
              >
                {role === 'all' ? 'All Members' : role.charAt(0).toUpperCase() + role.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── USERS GRID / TABLE ───────────────────────── */}
      <div className="flex-1 overflow-y-auto min-h-0 px-3 sm:px-6 pt-2 pb-4 max-w-6xl w-full mx-auto">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden divide-y divide-slate-100">
          {filteredUsers.length === 0 ? (
            <div className="p-12 text-center text-slate-400">
              <Users size={32} className="mx-auto mb-2 text-slate-300" />
              <p className="text-sm font-bold text-slate-700">No users found</p>
              <p className="text-xs text-slate-400 mt-1">Try adjusting your search or filters.</p>
            </div>
          ) : (
            filteredUsers.map((person) => (
              <div key={person._id} className="flex items-start sm:items-center justify-between p-3 sm:p-4 hover:bg-slate-50/80 transition-colors gap-3">
                {/* User details */}
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="flex-shrink-0">
                    <Avatar user={person} size="md" showOnline />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-bold text-slate-900 truncate">{person.name}</p>
                      <span className={`text-2xs font-extrabold px-2 py-0.5 rounded-full border flex-shrink-0 ${
                        person.role === 'Admin'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}>{person.role}</span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                      <span className="text-2xs text-slate-400 flex items-center gap-1 truncate max-w-[160px] sm:max-w-none">
                        <Mail size={11} />
                        {person.email}
                      </span>
                      <span className="text-2xs text-slate-300 hidden sm:inline">•</span>
                      <span className={`text-2xs font-bold ${
                        person.isOnline ? 'text-emerald-600' : 'text-slate-400'
                      }`}>{person.isOnline ? '● Online' : 'Offline'}</span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => handleStartChat(person._id)}
                    className="flex items-center gap-1.5 px-2 sm:px-3.5 py-2 rounded-xl bg-teal-50 hover:bg-teal-600 text-teal-800 hover:text-white border border-teal-200/80 hover:border-teal-600 text-xs font-bold shadow-2xs transition-all cursor-pointer active:scale-95"
                    title={`Send direct message to ${person.name}`}
                  >
                    <MessageSquare size={14} />
                    <span className="hidden sm:inline">Message</span>
                  </button>

                  {user?.role === 'Admin' && (
                    <button
                      type="button"
                      onClick={() => setUserToDelete(person)}
                      className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                      title={`Remove ${person.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Delete User Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(userToDelete)}
        onClose={() => setUserToDelete(null)}
        onConfirm={handleDeleteUser}
        title="Remove Employee"
        message={`Are you sure you want to remove ${userToDelete?.name} from the workspace? They will permanently lose access.`}
        confirmLabel="Remove User"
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
    </div>
  );
}
