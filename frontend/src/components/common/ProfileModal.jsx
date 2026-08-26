import { useState, useRef } from 'react';
import { Camera, Check, ShieldCheck, User, Mail, Calendar, Key, AlertCircle, Sparkles } from 'lucide-react';
import Modal from './Modal';
import Button from './Button';
import Avatar from './Avatar';
import useAuthStore from '../../store/authStore';
import { updateProfile } from '../../api/user.api';

export default function ProfileModal({ isOpen, onClose }) {
  const { user, setAuth, accessToken } = useAuthStore();
  const fileInputRef = useRef(null);

  const [name, setName] = useState(user?.name || '');
  const [avatarPreview, setAvatarPreview] = useState(user?.avatarUrl || '');
  const [avatarFile, setAvatarFile] = useState(null);
  
  // Password change fields
  const [showPasswordChange, setShowPasswordChange] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Handle avatar file selection
  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setAvatarFile(file);
      setAvatarPreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!name.trim()) {
      return setError('Name cannot be empty');
    }

    if (showPasswordChange) {
      if (!currentPassword) {
        return setError('Please enter your current password');
      }
      if (newPassword.length < 8) {
        return setError('New password must be at least 8 characters long');
      }
      if (newPassword !== confirmPassword) {
        return setError('New passwords do not match');
      }
    }

    setIsLoading(true);
    try {
      let res;
      if (avatarFile) {
        const formData = new FormData();
        formData.append('name', name.trim());
        formData.append('avatar', avatarFile);
        if (showPasswordChange) {
          formData.append('currentPassword', currentPassword);
          formData.append('newPassword', newPassword);
        }
        res = await updateProfile(formData);
      } else {
        const payload = { name: name.trim() };
        if (showPasswordChange) {
          payload.currentPassword = currentPassword;
          payload.newPassword = newPassword;
        }
        res = await updateProfile(payload);
      }

      const updatedUser = res.data.data;
      setAuth(updatedUser, accessToken);
      setSuccess('Profile updated successfully!');
      
      // Reset password fields
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowPasswordChange(false);

      setTimeout(() => {
        setSuccess('');
        onClose();
      }, 1200);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setIsLoading(false);
    }
  };

  const tempUser = {
    ...user,
    name: name || user?.name,
    avatarUrl: avatarPreview || user?.avatarUrl,
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="User Profile & Settings" className="max-w-md">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Avatar header */}
        <div className="flex flex-col items-center justify-center pt-1 pb-3 text-center">
          <div className="relative group cursor-pointer mb-2" onClick={() => fileInputRef.current?.click()}>
            <Avatar user={tempUser} size="xl" />
            <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <Camera size={20} className="text-white" />
            </div>
            <button
              type="button"
              className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-brand-600 text-white flex items-center justify-center shadow-sm border-2 border-white"
              title="Change avatar photo"
            >
              <Camera size={12} />
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleAvatarChange}
          />
          <p className="text-xs text-slate-500">Click photo to upload new picture</p>
        </div>

        {/* User Info overview */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 space-y-2 text-xs text-slate-600">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-medium text-slate-500">
              <Mail size={13} /> Email
            </span>
            <span className="font-semibold text-slate-800 truncate max-w-[200px]">{user?.email}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-medium text-slate-500">
              {user?.role === 'Admin' ? <ShieldCheck size={13} className="text-amber-600" /> : <User size={13} />} Role
            </span>
            <span className={`font-semibold px-2 py-0.5 rounded-full text-2xs ${user?.role === 'Admin' ? 'bg-amber-100 text-amber-800' : 'bg-slate-200 text-slate-800'}`}>
              {user?.role}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-medium text-slate-500">
              <Calendar size={13} /> Joined
            </span>
            <span className="text-slate-700">
              {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'Active'}
            </span>
          </div>
        </div>

        {/* Edit Name */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Display Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input-base text-slate-900 bg-white border-slate-300"
            placeholder="Your full name"
            required
          />
        </div>

        {/* Password change toggle */}
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowPasswordChange(!showPasswordChange)}
            className="text-xs font-medium text-brand-600 hover:text-brand-700 flex items-center gap-1.5 transition-colors"
          >
            <Key size={13} />
            {showPasswordChange ? 'Cancel password change' : 'Change account password'}
          </button>

          {showPasswordChange && (
            <div className="mt-3 p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5 animate-slide-up">
              <div>
                <label className="block text-2xs font-medium text-slate-600 mb-1">Current Password</label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="input-base py-1.5 text-xs bg-white border-slate-300"
                  placeholder="••••••••"
                />
              </div>
              <div>
                <label className="block text-2xs font-medium text-slate-600 mb-1">New Password (min 8 chars)</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="input-base py-1.5 text-xs bg-white border-slate-300"
                  placeholder="••••••••"
                />
              </div>
              <div>
                <label className="block text-2xs font-medium text-slate-600 mb-1">Confirm New Password</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="input-base py-1.5 text-xs bg-white border-slate-300"
                  placeholder="••••••••"
                />
              </div>
            </div>
          )}
        </div>

        {/* Feedback messages */}
        {error && (
          <div className="flex items-center gap-2 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs animate-shake">
            <AlertCircle size={14} className="flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs animate-fade-in">
            <Check size={14} className="flex-shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-200">
          <Button variant="secondary" size="sm" type="button" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" type="submit" isLoading={isLoading}>
            Save Changes
          </Button>
        </div>
      </form>
    </Modal>
  );
}
