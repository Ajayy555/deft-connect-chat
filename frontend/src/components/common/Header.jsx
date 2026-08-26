import { Menu, LogOut } from 'lucide-react';
import useAuthStore from '../../store/authStore';
import Avatar from './Avatar';
import NotificationBell from './NotificationBell';

/**
 * Reusable Header component for consistent top navigation.
 * Accepts any custom leftContent (like titles or active chat info)
 * and keeps the profile, logout, and notification bell unified.
 */
export default function Header({ leftContent, onOpenMobileSidebar, onLogout, onShowProfile }) {
  const { user } = useAuthStore();

  return (
    <header className="hidden md:flex items-center justify-between px-4 sm:px-5 py-3 bg-white border-b border-slate-200 shadow-2xs z-10 w-full">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {onOpenMobileSidebar && (
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="md:hidden p-2 -ml-1 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer flex-shrink-0"
            title="Open sidebar"
          >
            <Menu size={18} />
          </button>
        )}
        {leftContent}
      </div>

      {/* Right actions (Notification, Profile, Logout) */}
      <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0">
        <NotificationBell />
        
        <button
          type="button"
          onClick={onShowProfile}
          className="flex items-center gap-2 p-1.5 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
          title="Profile"
        >
          <Avatar user={user} size="sm" showOnline />
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
          title="Sign Out"
        >
          <LogOut size={16} />
        </button>
      </div>
    </header>
  );
}
