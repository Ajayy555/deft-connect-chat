import { useState, useEffect } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import Avatar from '../common/Avatar';
import { updateMembers } from '../../api/conversation.api';
import useAuthStore from '../../store/authStore';
import useChatStore from '../../store/chatStore';
import { Check } from 'lucide-react';

/**
 * ManageMembersModal — allows admins to add/remove members from an existing group chat.
 */
export default function ManageMembersModal({ isOpen, onClose, conversation }) {
  const { user } = useAuthStore();
  const { users, upsertConversation } = useChatStore();
  const [selected, setSelected] = useState([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Initialize selected members from current conversation state
  useEffect(() => {
    if (conversation && conversation.members) {
      const memberIds = conversation.members.map((m) => (m._id || m).toString());
      setSelected(memberIds);
    }
  }, [conversation, isOpen]);

  if (!conversation) return null;

  // Filter out the current user (admin is always in the group)
  const eligible = users.filter((u) => {
    const uId = (u._id || u.id || '').toString();
    const myId = (user?._id || user?.id || '').toString();
    return uId !== myId;
  });

  const toggle = (id) => {
    setSelected((prev) => {
      // Prevent removing the admin from the group if they click themselves (though they are not eligible, safety check)
      const myId = (user?._id || user?.id || '').toString();
      if (id === myId) return prev;
      return prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
    });
  };

  const handleClose = () => {
    setError('');
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    const initialMemberIds = conversation.members.map((m) => (m._id || m).toString());
    const myId = (user?._id || user?.id || '').toString();

    // Calculate additions: selected now, but not initially
    const add = selected.filter((id) => !initialMemberIds.includes(id) && id !== myId);
    // Calculate removals: initially members, but not selected now
    const remove = initialMemberIds.filter((id) => !selected.includes(id) && id !== myId);

    if (add.length === 0 && remove.length === 0) {
      handleClose();
      setIsLoading(false);
      return;
    }

    try {
      const res = await updateMembers(conversation._id, { add, remove });
      upsertConversation(res.data.data);
      handleClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update members');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={`Manage Members — ${conversation.name}`}>
      <form onSubmit={handleSubmit} className="space-y-4" id="manage-members-form">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Select Group Members
            </label>
            <span className="text-2xs font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full">
              {selected.length} members
            </span>
          </div>

          <div className="max-h-64 overflow-y-auto space-y-1 rounded-xl bg-slate-50 border border-slate-200 p-2">
            {eligible.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No team members found</p>
            ) : (
              eligible.map((u) => {
                const isSelected = selected.includes(u._id);
                return (
                  <button
                    key={u._id}
                    type="button"
                    onClick={() => toggle(u._id)}
                    className={[
                      'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors cursor-pointer',
                      isSelected
                        ? 'bg-teal-50 border border-teal-200/80 text-teal-950 font-medium'
                        : 'hover:bg-white text-slate-700',
                    ].join(' ')}
                  >
                    <Avatar user={u} size="sm" showOnline />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate leading-tight">{u.name}</p>
                      <p className="text-2xs text-slate-400 truncate">{u.role}</p>
                    </div>
                    {isSelected && (
                      <span className="w-5 h-5 rounded-full bg-teal-600 flex items-center justify-center flex-shrink-0 text-white shadow-xs">
                        <Check size={12} strokeWidth={3} />
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {error && (
          <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
          <Button variant="secondary" size="sm" type="button" onClick={handleClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" type="submit" isLoading={isLoading} id="manage-members-submit">
            Save Changes
          </Button>
        </div>
      </form>
    </Modal>
  );
}
