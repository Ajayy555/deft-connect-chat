import { useState, useEffect } from 'react';
import { Menu, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/chat/Sidebar';
import ChatsView from '../components/chat/ChatsView';
import UsersView from '../components/users/UsersView';
import useChatStore from '../store/chatStore';
import { getWorkspaceUsers } from '../api/user.api';
import CreateGroupModal from '../components/admin/CreateGroupModal';
import CreateEmployeeModal from '../components/admin/CreateEmployeeModal';
import useAuthStore from '../store/authStore';
import { requestFirebaseToken } from '../firebase/firebase';
import { logout as logoutApi } from '../api/auth.api';
import NotificationBell from '../components/common/NotificationBell';
import Avatar from '../components/common/Avatar';
import ProfileModal from '../components/common/ProfileModal';

export default function EmployeeDashboard() {
  const navigate = useNavigate();
  const { 
    upsertConversation, setActiveConversation, setUsers,
    currentView, setCurrentView 
  } = useChatStore();
  const { user, logout } = useAuthStore();
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showCreateEmployee, setShowCreateEmployee] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState(Notification.permission);

    // useEffect(() => {
    //   if (user && Notification.permission === 'granted') {
    //     requestFirebaseToken();
    //   }
    // }, [user]);

  const handleLogout = async () => {
    await logoutApi().catch(() => {});
    logout();
    navigate('/login');
  };

  const handleEnableNotifications = async () => {
    await requestFirebaseToken();
    setNotificationPermission(Notification.permission);
  };

  const handleGroupCreated = (conv) => {
    upsertConversation(conv);
    setActiveConversation(conv._id);
    setCurrentView('chat');
    setShowCreateGroup(false);
  };

  const handleEmployeeCreated = async () => {
    try {
      const res = await getWorkspaceUsers();
      setUsers(res.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-100 relative">
      {/* Sidebar with 2 Options: [Chat & Group] vs [Users] */}
      <Sidebar
        isOpen={mobileSidebarOpen}
        onClose={() => setMobileSidebarOpen(false)}
        currentView={currentView}
        onSelectView={(view) => setCurrentView(view)}
        onCreateGroup={() => setShowCreateGroup(true)}
        onCreateEmployee={() => setShowCreateEmployee(true)}
      />

      {/* Main Workspace Area (Renders either ChatWindow OR UsersView) */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden relative">
      {/* ── UNIFIED MOBILE TOP NAVBAR (hidden on desktop) ── */}
      <header className="md:hidden flex items-center justify-between px-3 py-2.5 bg-white border-b border-slate-200 shrink-0 shadow-xs z-20">
        {/* Left: Hamburger */}
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(true)}
          className="flex items-center gap-2 p-1.5 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
        >
          <Menu size={20} />
        </button>

        {/* Center: App name */}
        <span className="text-sm font-extrabold text-teal-700 tracking-wide">Deft Connect</span>

        {/* Right: Notifications + Avatar */}
        <div className="flex items-center gap-1">
          <NotificationBell />
          <button
            type="button"
            onClick={() => setShowProfile(true)}
            className="p-1 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <Avatar user={user} size="sm" showOnline />
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="p-1.5 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
            title="Sign Out"
          >
            <LogOut size={15} />
          </button>
        </div>
      </header>


        {currentView === 'chat' ? (
          <ChatsView 
            onOpenMobileSidebar={() => setMobileSidebarOpen(true)} 
            onCreateGroup={() => setShowCreateGroup(true)}
          />
        ) : (
          <UsersView
            onOpenChat={(convId) => {
              setCurrentView('chat');
            }}
            onAddEmployee={() => setShowCreateEmployee(true)}
            onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          />
        )}
      </div>

      {/* Admin Action Modals */}
      {user?.role === 'Admin' && (
        <>
          <CreateGroupModal
            isOpen={showCreateGroup}
            onClose={() => setShowCreateGroup(false)}
            onCreated={handleGroupCreated}
          />
          <CreateEmployeeModal
            isOpen={showCreateEmployee}
            onClose={() => setShowCreateEmployee(false)}
            onCreated={handleEmployeeCreated}
          />
        </>
      )}

      {/* Profile Modal (available for all roles on mobile) */}
      <ProfileModal isOpen={showProfile} onClose={() => setShowProfile(false)} />
    </div>
  );
}
