import { useMemo } from 'react';
import useAuthStore from '../../store/authStore';
import Avatar from '../common/Avatar';
import { Users, Trash2, Hash, User } from 'lucide-react';

const formatTime = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const now = new Date();

  // Compare calendar days by resetting hours
  const dDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const nowDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const diffMs = nowDate - dDate;
  const diffDays = Math.round(diffMs / 86400000);

  if (diffDays === 0)
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return d.toLocaleDateString([], { weekday: 'short' });
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
};

export default function ConversationItem({
  conversation,
  isActive,
  unread = 0,
  onClick,
  onDelete,
}) {
  const { user } = useAuthStore();

  const displayName = useMemo(() => {
    if (conversation.type === 'group') return conversation.name;
    const other = conversation.members?.find((m) => {
      const memId = (m?._id || m?.id || m).toString();
      const myId = (user?._id || user?.id || '').toString();
      return memId !== myId;
    });
    return other?.name || 'Direct Chat';
  }, [conversation, user]);

  const displayUser = useMemo(() => {
    if (conversation.type === 'group') return null;
    return conversation.members?.find((m) => {
      const memId = (m?._id || m?.id || m).toString();
      const myId = (user?._id || user?.id || '').toString();
      return memId !== myId;
    });
  }, [conversation, user]);

  const preview = conversation.lastMessage?.text || 'No messages yet';

  const canDelete =
    conversation.type === 'direct' ||
    user?.role === 'Admin' ||
    conversation.createdBy === user?._id;

  return (
    <div
      className={[
        'flex items-center gap-3 px-3.5 py-3 rounded-2xl cursor-pointer transition-all duration-150 relative select-none mx-2 my-1 group border',
        isActive
          ? 'bg-teal-50/90 text-teal-950 font-medium shadow-xs border-teal-200 border-l-4 border-l-teal-600'
          : unread > 0
          ? 'bg-red-50/60 hover:bg-red-50/90 border-red-200/80 text-slate-800'
          : 'hover:bg-slate-100/90 text-slate-700 border-transparent',
      ].join(' ')}
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onClick()}
      id={`conv-item-${conversation._id}`}
    >
      {/* Avatar */}
      <div className="relative flex-shrink-0">
        {conversation.type === 'group' ? (
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-teal-600 to-emerald-500 flex items-center justify-center text-white text-xs font-bold shadow-xs">
            <Users size={18} />
          </div>
        ) : (
          <Avatar user={displayUser} size="md" showOnline />
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <p
              className={[
                'text-xs truncate leading-tight',
                isActive
                  ? 'font-extrabold text-teal-950'
                  : unread > 0
                  ? 'font-extrabold text-slate-900'
                  : 'font-semibold text-slate-800',
              ].join(' ')}
            >
              {displayName}
            </p>

            {/* Clear Type Badge */}
            <span
              className={`text-2xs font-bold px-1.5 py-0.2 rounded-md flex-shrink-0 ${
                conversation.type === 'group'
                  ? 'bg-teal-100/80 text-teal-800 border border-teal-200/80'
                  : 'bg-slate-200/70 text-slate-600'
              }`}
            >
              {conversation.type === 'group' ? 'Group' : 'Direct'}
            </span>
          </div>

          <span className="text-2xs text-slate-400 flex-shrink-0 font-medium">
            {formatTime(conversation.lastMessage?.createdAt || conversation.updatedAt)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-1 mt-1">
          <p
            className={[
              'text-2xs truncate leading-normal flex-1 mr-1',
              unread > 0 ? 'font-bold text-red-600' : 'text-slate-500',
            ].join(' ')}
          >
            {preview}
          </p>

          {/* Unread alarm pill */}
          {unread > 0 && (
            <span
              className="flex-shrink-0 bg-red-500 text-white font-extrabold text-2xs px-2 py-0.5 min-w-[20px] text-center rounded-full shadow-xs animate-pulse"
              title={`${unread} unread messages`}
            >
              {unread > 99 ? '99+' : unread}
            </span>
          )}

          {/* Delete Action button on hover */}
          {canDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(conversation);
              }}
              className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all flex-shrink-0 cursor-pointer"
              title="Delete conversation"
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
