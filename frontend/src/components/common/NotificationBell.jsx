import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, MessageSquare, UserCheck, Trash2, X, Circle } from 'lucide-react';
import useNotificationStore from '../../store/notificationStore';
import useChatStore from '../../store/chatStore';
import useAuthStore from '../../store/authStore';
import Avatar from './Avatar';
import { getNotifications, markAsRead, markAllAsRead } from '../../api/notification.api';
import { getSocket } from '../../hooks/useSocket';

export default function NotificationBell() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [dbNotifications, setDbNotifications] = useState([]);
  const { toasts, removeToast, addToast } = useNotificationStore();
  const { setActiveConversation, setCurrentView } = useChatStore();
  const { user } = useAuthStore();
  const dropdownRef = useRef(null);

  const unreadDbNotifications = dbNotifications.filter(n => !n.read).length;
  // Bell count is solely based on explicit system/DB notifications and toasts
  const totalUnread = unreadDbNotifications + toasts.length;

  useEffect(() => {
    const fetchNotifs = async () => {
      try {
        const res = await getNotifications();
        setDbNotifications(res.data.data);
      } catch (error) {
        console.error('Failed to fetch notifications', error);
      }
    };
    fetchNotifs();
  }, []);

  // Listen to new messages and notifications in real-time to update the notification bell
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !user) return;
    
    const handleNewMessage = (msg) => {
      const senderIdStr = msg.senderId?._id || msg.senderId;
      if (senderIdStr === user._id) return; // don't notify self

      const contentText = msg.text || (msg.type === 'image' ? '📷 Image' : (msg.type === 'voice' ? '🎙️ Voice note' : '📎 File attached'));

      const newNotif = {
        _id: 'temp-' + Date.now(),
        type: 'NEW_MESSAGE',
        content: contentText,
        sender: msg.senderId, // populated object or ID
        read: false,
        relatedId: msg.conversationId,
        createdAt: new Date().toISOString()
      };
      setDbNotifications(prev => [newNotif, ...prev]);
    };

    const handleNewNotification = (notif) => {
      setDbNotifications(prev => [notif, ...prev]);

      addToast({
        title: 'New Group Invitation',
        description: notif.content,
        avatar: notif.sender,
        type: 'online',
        duration: 4500,
        onClick: () => {
          if (notif.relatedId) {
            setCurrentView('chat');
            setActiveConversation(notif.relatedId);
            navigate('/chat');
          }
        }
      });
    };
    
    socket.on('receive_message', handleNewMessage);
    socket.on('new_notification', handleNewNotification);

    return () => {
      socket.off('receive_message', handleNewMessage);
      socket.off('new_notification', handleNewNotification);
    };
  }, [user]);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const formatTimeAgo = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    const now = new Date();
    const diffMs = now - d;
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHrs = Math.floor(diffMins / 60);
    if (diffHrs < 24) return `${diffHrs}h ago`;
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  const handleNotificationClick = async (notif) => {
    if (!notif.read && !notif._id.startsWith('temp-')) {
      try {
        await markAsRead(notif._id);
        setDbNotifications(prev => prev.map(n => n._id === notif._id ? { ...n, read: true } : n));
      } catch (error) {
        console.error(error);
      }
    } else if (!notif.read && notif._id.startsWith('temp-')) {
      setDbNotifications(prev => prev.map(n => n._id === notif._id ? { ...n, read: true } : n));
    }
    
    if (notif.relatedId) {
      setCurrentView('chat');
      setActiveConversation(notif.relatedId);
      navigate('/chat');
    }
    
    setIsOpen(false);
  };

  const combinedNotifications = [
    ...toasts.map(t => ({ _id: t.id, type: 'TOAST', content: t.title, desc: t.description, read: false, createdAt: new Date().toISOString(), ...t })),
    ...dbNotifications
  ];

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={[
          'relative p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer',
          isOpen ? 'bg-slate-100 text-teal-700' : '',
        ].join(' ')}
        title="Notifications"
        id="notification-bell-btn"
      >
        <Bell size={18} />
        {totalUnread > 0 && (
          <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-red-500 text-white text-2xs font-extrabold flex items-center justify-center animate-pulse">
            {totalUnread > 9 ? '9+' : totalUnread}
          </span>
        )}
      </button>

      {/* Notification Dropdown Panel */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-92 bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 overflow-hidden animate-slide-up select-none">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50/70">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-xs text-slate-900">Notifications</span>
              {totalUnread > 0 && (
                <span className="bg-red-100 text-red-800 text-2xs font-extrabold px-2 py-0.5 rounded-full">
                  {totalUnread} new
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {combinedNotifications.length === 0 ? (
              <div className="p-8 text-center text-slate-400">
                <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-2 text-slate-400">
                  <Bell size={18} />
                </div>
                <p className="text-xs font-bold text-slate-700">No new notifications</p>
                <p className="text-2xs text-slate-400 mt-0.5">You're all caught up with your team!</p>
              </div>
            ) : (
              combinedNotifications.map((item) => (
                <div
                  key={item._id}
                  onClick={() => {
                    if (item.type === 'TOAST') {
                      item.onClick?.();
                      removeToast(item.id);
                      navigate('/chat');
                      setIsOpen(false);
                    } else {
                      handleNotificationClick(item);
                    }
                  }}
                  className={`flex items-start gap-3 p-3 hover:bg-slate-50 cursor-pointer transition-all border-l-4 ${!item.read ? 'bg-red-50/20 border-l-red-500' : 'border-l-transparent'}`}
                >
                  <div className="flex-shrink-0 mt-0.5">
                    {item.type === 'TOAST' ? (
                       item.avatar ? (
                        <Avatar user={item.avatar} size="xs" />
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-red-50 text-red-600 flex items-center justify-center">
                          <MessageSquare size={13} />
                        </div>
                      )
                    ) : (
                      item.sender ? (
                        <Avatar user={item.sender} size="xs" showOnline={false} />
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-red-50 text-red-600 flex items-center justify-center">
                          <Bell size={13} />
                        </div>
                      )
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <p className={`text-xs ${!item.read ? 'font-extrabold text-slate-900' : 'font-semibold text-slate-700'} truncate`}>
                        {item.type === 'TOAST' ? item.content : (item.sender?.name || 'System')}
                      </p>
                      <span className="text-2xs text-slate-400 font-medium whitespace-nowrap">
                        {formatTimeAgo(item.createdAt)}
                      </span>
                    </div>
                    <p className={`text-2xs ${!item.read ? 'text-slate-800' : 'text-slate-500'} mt-0.5 leading-normal`}>
                      {item.type === 'TOAST' ? item.desc : item.content}
                    </p>
                  </div>
                  {!item.read && (
                    <div className="flex-shrink-0 self-center pl-1">
                      <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse"></div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
