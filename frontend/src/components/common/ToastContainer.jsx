import { X, MessageSquare, UserCheck, AlertCircle, Bell } from 'lucide-react';
import useNotificationStore from '../../store/notificationStore';
import Avatar from './Avatar';

export default function ToastContainer() {
  const { toasts, removeToast } = useNotificationStore();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none select-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          onClick={() => {
            toast.onClick?.();
            removeToast(toast.id);
          }}
          className={[
            'pointer-events-auto flex items-start gap-3 p-3.5 bg-white border border-slate-200/90 rounded-2xl shadow-xl animate-slide-up cursor-pointer hover:border-teal-400 transition-all duration-150',
            toast.type === 'online' ? 'border-l-4 border-l-emerald-500' : 'border-l-4 border-l-teal-600',
          ].join(' ')}
        >
          {/* Icon / Avatar */}
          <div className="flex-shrink-0 mt-0.5">
            {toast.avatar ? (
              <Avatar user={toast.avatar} size="sm" showOnline={toast.type === 'online'} />
            ) : toast.type === 'online' ? (
              <div className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <UserCheck size={16} />
              </div>
            ) : (
              <div className="w-8 h-8 rounded-full bg-teal-50 text-teal-600 flex items-center justify-center">
                <MessageSquare size={16} />
              </div>
            )}
          </div>

          {/* Body */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <p className="text-xs font-bold text-slate-900 truncate">{toast.title}</p>
              <span className="text-2xs text-teal-600 font-semibold uppercase tracking-wider">Just now</span>
            </div>
            {toast.description && (
              <p className="text-xs text-slate-600 truncate mt-0.5 leading-normal">
                {toast.description}
              </p>
            )}
          </div>

          {/* Close button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              removeToast(toast.id);
            }}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors flex-shrink-0 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
