import { useState } from 'react';
import { Menu } from 'lucide-react';
import Sidebar from '../components/chat/Sidebar';
import ChatsView from '../components/chat/ChatsView';
import UsersView from '../components/users/UsersView';
import useChatStore from '../store/chatStore';
import { getWorkspaceUsers } from '../api/user.api';
import CreateGroupModal from '../components/admin/CreateGroupModal';
import CreateEmployeeModal from '../components/admin/CreateEmployeeModal';
import useAuthStore from '../store/authStore';
import { requestFirebaseToken } from '../firebase/firebase';
import { useEffect } from 'react';

export default function EmployeeDashboard() {
  const { 
    upsertConversation, setActiveConversation, setUsers,
    currentView, setCurrentView 
  } = useChatStore();
  const { user } = useAuthStore();
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showCreateEmployee, setShowCreateEmployee] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState(Notification.permission);

  useEffect(() => {
    if (user && Notification.permission === 'granted') {
      requestFirebaseToken();
    }
  }, [user]);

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
        {notificationPermission === 'default' && (
          <div className="bg-teal-700 text-white px-4 py-2.5 flex items-center justify-between shadow-sm z-10 shrink-0 animate-fade-in">
            <span className="text-xs font-semibold">Enable push notifications so you don't miss any messages!</span>
            <button 
              type="button"
              onClick={handleEnableNotifications}
              className="px-3 py-1.5 bg-white hover:bg-teal-50 text-teal-800 font-bold rounded-lg text-xs transition-colors cursor-pointer"
            >
              Enable
            </button>
          </div>
        )}

        {/* Mobile top trigger */}
        <div className="md:hidden flex items-center justify-between px-4 py-2.5 bg-white border-b border-slate-200 shrink-0">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 flex items-center gap-2 text-xs font-bold"
          >
            <Menu size={18} />
            <span>Open Menu</span>
          </button>
          <span className="text-xs font-extrabold text-teal-700">Deft Connect</span>
        </div>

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
    </div>
  );
}
