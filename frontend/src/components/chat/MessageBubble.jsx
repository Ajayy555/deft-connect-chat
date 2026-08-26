import Avatar from '../common/Avatar';
import SeenTicks from './SeenTicks';
import AttachmentPreview from './AttachmentPreview';
import useAuthStore from '../../store/authStore';

const formatTime = (dateStr) =>
  dateStr
    ? new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';

export default function MessageBubble({ message, showAvatar = false }) {
  const { user } = useAuthStore();

  const myId = (user?._id || user?.id || '').toString();
  const senderId =
    typeof message.senderId === 'object' && message.senderId !== null
      ? (message.senderId._id || message.senderId.id || message.senderId).toString()
      : (message.senderId || '').toString();

  const isOwn = Boolean(myId && senderId && myId === senderId);
  const senderName =
    typeof message.senderId === 'object' && message.senderId !== null
      ? message.senderId.name || 'Team Member'
      : 'Team Member';

  if (message.isDeleted) {
    return (
      <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'} my-1 animate-fade-in`}>
        <div className="text-xs text-slate-400 italic bg-slate-100/80 border border-slate-200/60 rounded-xl px-3 py-1.5">
          🚫 This message was deleted
        </div>
      </div>
    );
  }

  // Filter out system placeholder labels from appearing as regular chat text
  const isPlaceholderText =
    !message.text ||
    message.text.startsWith('[') ||
    message.text === '🎙️ Voice note' ||
    message.text === '📷 Image';

  return (
    <div
      className={`flex items-end gap-2 my-1.5 animate-fade-in ${
        isOwn ? 'flex-row-reverse justify-start' : 'flex-row justify-start'
      }`}
    >
      {/* Avatar for group chats (only for received messages) */}
      {showAvatar && !isOwn && (
        <div className="flex-shrink-0 mb-0.5">
          <Avatar user={message.senderId} size="xs" />
        </div>
      )}
      {showAvatar && isOwn && <div className="w-6 flex-shrink-0" />}

      <div className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'} max-w-[85%] sm:max-w-[72%]`}>
        {/* Sender name in group */}
        {showAvatar && !isOwn && (
          <span className="text-2xs font-semibold text-teal-700 ml-2 mb-1">
            {senderName}
          </span>
        )}

        {/* Message bubble card */}
        <div
          className={[
            'rounded-2xl px-4 py-2.5 shadow-sm text-sm transition-all duration-150',
            isOwn
              ? 'bg-teal-600 text-white rounded-br-xs'
              : 'bg-white text-slate-800 border border-slate-200/90 rounded-bl-xs',
          ].join(' ')}
        >
          {/* Text Content (if genuine message text) */}
          {!isPlaceholderText && (
            <p className="leading-relaxed whitespace-pre-wrap break-words select-text">
              {message.text}
            </p>
          )}

          {/* Attachment Preview (Image, Audio/Voice, or File) */}
          {message.attachment?.url && (
            <AttachmentPreview
              url={message.attachment.url}
              mimeType={message.attachment.mimeType}
              type={message.type}
              durationSec={message.attachment.durationSec}
              isOwn={isOwn}
            />
          )}

          {/* Timestamp and seen ticks */}
          <div
            className={[
              'flex items-center gap-1.5 mt-1 justify-end select-none',
              isOwn ? 'text-teal-100/80' : 'text-slate-400',
            ].join(' ')}
          >
            <span className="text-2xs tabular-nums">
              {formatTime(message.createdAt)}
            </span>
            {isOwn && <SeenTicks seenBy={message.seenBy || []} isOwn={isOwn} />}
          </div>
        </div>
      </div>
    </div>
  );
}
