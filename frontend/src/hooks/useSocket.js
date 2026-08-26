import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import useAuthStore from '../store/authStore';
import useChatStore from '../store/chatStore';
import useNotificationStore from '../store/notificationStore';

let socketInstance = null;
const notifiedMessageIds = new Set();

const useSocket = () => {
  const { accessToken, user, logout } = useAuthStore();
  const {
    appendMessage,
    updateMessageSeen,
    markAllMessagesSeen,
    setTyping,
    updateUserPresence,
    upsertConversation,
    incrementUnread,
    removeConversation,
    setActiveConversation,
    setCurrentView,
  } = useChatStore();

  const { addToast } = useNotificationStore();
  const socketRef = useRef(null);

  useEffect(() => {
    if (!accessToken || !user) return;

    const backendUrl = import.meta.env.VITE_BACKEND_URL || '';
    const socket = io(backendUrl || '/', {
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });

    socketRef.current = socket;
    socketInstance = socket;

    socket.on('connect', () => {
      console.log('[Socket] Connected as user:', user.name);
      socket.emit('join_conversations');
    });

    socket.on('receive_message', (message) => {
      const convId = message.conversationId;
      const msgId = (message._id || message.id || '').toString();
      const myId = (user?._id || user?.id || '').toString();
      const senderId = (message.senderId?._id || message.senderId?.id || message.senderId || '').toString();
      const isFromMe = Boolean(myId && senderId && myId === senderId);

      appendMessage(convId, message);

      // Update sidebar preview
      upsertConversation({
        _id: convId,
        lastMessage: {
          text: message.text || (message.type === 'voice' ? '🎙️ Voice note' : message.type === 'image' ? '📷 Image' : `📎 File`),
          senderId: message.senderId,
          createdAt: message.createdAt,
        },
        updatedAt: message.createdAt,
      });

      // Deduplicate toast notifications strictly by message._id
      if (!isFromMe && msgId && !notifiedMessageIds.has(msgId)) {
        notifiedMessageIds.add(msgId);
        // Keep set size manageable
        if (notifiedMessageIds.size > 200) {
          const first = notifiedMessageIds.values().next().value;
          notifiedMessageIds.delete(first);
        }

        const state = useChatStore.getState();
        const isCurrentActive = state.activeConversationId === convId;

        if (!isCurrentActive || document.hidden) {
          incrementUnread(convId);

          const senderName = typeof message.senderId === 'object' ? message.senderId?.name : 'Colleague';
          const msgSnippet = message.text || (message.type === 'voice' ? '🎙️ Sent a voice note' : message.type === 'image' ? '📷 Sent an image' : '📎 Sent a file');

          addToast({
            title: senderName,
            description: msgSnippet,
            avatar: typeof message.senderId === 'object' ? message.senderId : null,
            type: 'message',
            onClick: () => {
              setCurrentView('chat');
              setActiveConversation(convId);
            },
          });
        }
      }
    });

    socket.on('message_seen', ({ messageId, userId, seenAt, conversationId }) => {
      if (conversationId) {
        updateMessageSeen(conversationId, messageId, userId, seenAt);
      }
    });

    socket.on('conversation_seen', ({ conversationId, userId, seenAt }) => {
      if (conversationId) {
        markAllMessagesSeen(conversationId, userId, seenAt);
      }
    });

    socket.on('typing', ({ userId, conversationId }) => {
      if (userId !== user._id) {
        setTyping(conversationId, userId, true);
      }
    });

    socket.on('stop_typing', ({ userId, conversationId }) => {
      setTyping(conversationId, userId, false);
    });

    socket.on('user_online', ({ userId }) => {
      updateUserPresence(userId, true, null);

      const allUsers = useChatStore.getState().users;
      const onlineUser = allUsers.find((u) => (u._id || u.id || '').toString() === userId.toString());
      if (onlineUser && onlineUser._id !== user._id) {
        addToast({
          title: `${onlineUser.name} is now online`,
          description: 'Available to chat in workspace',
          avatar: onlineUser,
          type: 'online',
          duration: 3500,
        });
      }
    });

    socket.on('user_offline', ({ userId, lastSeenAt }) => {
      updateUserPresence(userId, false, lastSeenAt);
    });

    socket.on('conversation_deleted', ({ conversationId }) => {
      removeConversation(conversationId);
    });

    socket.on('new_conversation', (conv) => {
      upsertConversation(conv);
      socket.emit('join_conversations');
    });

    socket.on('conversation_updated', (conv) => {
      const myId = (user?._id || user?.id || '').toString();
      const isMember = conv.members?.some(m => (m._id || m).toString() === myId);
      if (isMember) {
        upsertConversation(conv);
        socket.emit('join_conversations'); // rejoin in case we need to listen
      } else {
        removeConversation(conv._id);
      }
    });

    socket.on('user_deleted', ({ userId }) => {
      const myId = (user?._id || user?.id || '').toString();
      if (userId.toString() === myId) {
        logout();
        alert('Your account has been deleted by an administrator.');
      }
    });

    socket.on('connect_error', (err) => {
      console.warn('[Socket] connection warning:', err.message);
    });

    return () => {
      socket.disconnect();
      socketInstance = null;
    };
  }, [accessToken, user]);

  return socketRef;
};

// Re-join rooms helper
export const rejoinConversations = () => {
  socketInstance?.emit('join_conversations');
};

export const getSocket = () => socketInstance;
export default useSocket;
