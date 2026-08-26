import { useRef, useState, useCallback } from 'react';
import { Send, Paperclip, Mic, Image as ImageIcon, Loader2 } from 'lucide-react';
import { sendMessage, uploadFile } from '../../api/message.api';
import { getSocket } from '../../hooks/useSocket';
import useChatStore from '../../store/chatStore';
import VoiceRecorder from './VoiceRecorder';

const TYPING_DEBOUNCE_MS = 1200;

export default function MessageInput({ conversationId }) {
  const [text, setText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [showVoice, setShowVoice] = useState(false);
  const fileInputRef = useRef(null);
  const typingTimerRef = useRef(null);
  const isTypingRef = useRef(false);
  const textareaRef = useRef(null);
  const { appendMessage, upsertConversation } = useChatStore();

  const emitTyping = useCallback((typing) => {
    const socket = getSocket();
    if (!socket || !socket.connected) return;
    if (typing && !isTypingRef.current) {
      isTypingRef.current = true;
      socket.emit('typing', { conversationId });
    } else if (!typing && isTypingRef.current) {
      isTypingRef.current = false;
      socket.emit('stop_typing', { conversationId });
    }
  }, [conversationId]);

  const handleChange = (e) => {
    setText(e.target.value);
    emitTyping(true);
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => emitTyping(false), TYPING_DEBOUNCE_MS);
  };

  const handleSend = async () => {
    const trimmed = text.trim();
    if (!trimmed || isSending) return;

    const socket = getSocket();
    emitTyping(false);
    clearTimeout(typingTimerRef.current);
    isTypingRef.current = false;

    setText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = '42px';
    }

    // Try socket first (real-time) with acknowledgment
    if (socket && socket.connected) {
      socket.emit(
        'send_message',
        { conversationId, type: 'text', text: trimmed },
        (ack) => {
          if (ack?.success && ack?.data) {
            appendMessage(conversationId, ack.data);
          }
        }
      );
      return;
    }

    // REST fallback if socket disconnected
    setIsSending(true);
    try {
      const res = await sendMessage(conversationId, { type: 'text', text: trimmed });
      appendMessage(conversationId, res.data.data);
      upsertConversation({
        _id: conversationId,
        lastMessage: {
          text: trimmed,
          senderId: res.data.data.senderId,
          createdAt: res.data.data.createdAt,
        },
        updatedAt: res.data.data.createdAt,
      });
    } catch (err) {
      console.error('Failed to send message:', err);
      setText(trimmed); // Restore text on failure
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    setIsSending(true);
    try {
      const res = await uploadFile(conversationId, formData);
      const msg = res.data.data;
      appendMessage(conversationId, msg);
      upsertConversation({
        _id: conversationId,
        lastMessage: {
          text: `[${msg.type}]`,
          senderId: msg.senderId,
          createdAt: msg.createdAt,
        },
        updatedAt: msg.createdAt,
      });
    } catch (err) {
      console.error('Upload error:', err);
      alert(err.response?.data?.message || 'File upload failed');
    } finally {
      setIsSending(false);
      e.target.value = '';
    }
  };

  const handleVoiceSend = async (blob, durationSec) => {
    const ext = blob.type.includes('mp4') ? 'mp4' : blob.type.includes('ogg') ? 'ogg' : 'webm';
    const formData = new FormData();
    formData.append('file', blob, `voice-note.${ext}`);
    if (durationSec) {
      formData.append('durationSec', durationSec.toString());
    }
    setIsSending(true);
    try {
      const res = await uploadFile(conversationId, formData);
      const msg = res.data.data;
      appendMessage(conversationId, msg);
      upsertConversation({
        _id: conversationId,
        lastMessage: {
          text: '🎙️ Voice note',
          senderId: msg.senderId,
          createdAt: msg.createdAt,
        },
        updatedAt: msg.createdAt,
      });
    } catch (err) {
      console.error('Voice upload error:', err);
      alert('Failed to send voice note');
    } finally {
      setIsSending(false);
      setShowVoice(false);
    }
  };

  return (
    <div className="border-t border-slate-200 bg-white px-4 py-3 shadow-xs">
      {showVoice ? (
        <VoiceRecorder onSend={handleVoiceSend} onCancel={() => setShowVoice(false)} />
      ) : (
        <div className="flex items-end gap-2">
          {/* File attach button */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isSending}
            className="p-2.5 rounded-xl text-slate-500 hover:text-teal-600 hover:bg-slate-100 transition-colors flex-shrink-0 cursor-pointer disabled:opacity-50"
            title="Attach image or file"
            id="attach-file-btn"
          >
            <Paperclip size={18} />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept="image/*,audio/*,.pdf,.doc,.docx,.txt"
            onChange={handleFileSelect}
            id="file-input"
          />

          {/* Text input area */}
          <div className="flex-1 relative">
            <textarea
              ref={textareaRef}
              value={text}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              placeholder="Type your message… (Press Enter to send)"
              rows={1}
              disabled={isSending}
              className="w-full bg-slate-100/80 hover:bg-slate-100 focus:bg-white border border-slate-200 rounded-2xl px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all duration-150 resize-none min-h-[42px] max-h-32 leading-5 scrollbar-none"
              style={{ height: '42px' }}
              onInput={(e) => {
                e.target.style.height = '42px';
                e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
              }}
              id="message-input"
            />
          </div>

          {/* Voice recorder trigger button */}
          <button
            type="button"
            onClick={() => setShowVoice(true)}
            disabled={isSending}
            className="p-2.5 rounded-xl text-slate-500 hover:text-teal-600 hover:bg-slate-100 transition-colors flex-shrink-0 cursor-pointer disabled:opacity-50"
            title="Record voice note"
            id="voice-btn"
          >
            <Mic size={18} />
          </button>

          {/* Send button */}
          <button
            type="button"
            onClick={handleSend}
            disabled={!text.trim() || isSending}
            className="p-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white shadow-xs transition-all duration-150 flex-shrink-0 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer active:scale-95 flex items-center justify-center min-w-[42px] min-h-[42px]"
            title="Send message"
            id="send-message-btn"
          >
            {isSending ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <Send size={18} />
            )}
          </button>
        </div>
      )}
    </div>
  );
}
