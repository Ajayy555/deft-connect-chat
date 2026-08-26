import { useState } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import Avatar from '../common/Avatar';
import { createGroup } from '../../api/conversation.api';
import useAuthStore from '../../store/authStore';
import useChatStore from '../../store/chatStore';
import { Check, Hash } from 'lucide-react';

export default function CreateGroupModal({ isOpen, onClose, onCreated }) {
  const { user } = useAuthStore();
  const { users } = useChatStore();
  const [name, setName] = useState('');
  const [selected, setSelected] = useState([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const eligible = users.filter((u) => {
    const uId = (u._id || u.id || '').toString();
    const myId = (user?._id || user?.id || '').toString();
    return uId !== myId;
  });

  const toggle = (id) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const reset = () => {
    setName('');
    setSelected([]);
    setError('');
  };
  const handleClose = () => {
    reset();
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return setError('Group name is required');
    if (selected.length === 0) return setError('Select at least one team member');
    setError('');
    setIsLoading(true);
    try {
      const res = await createGroup({ name: name.trim(), members: selected });
      onCreated(res.data.data);
      handleClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create group');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Create New Group Chat">
      <form onSubmit={handleSubmit} className="space-y-4" id="create-group-form">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="group-name">
            Group Name
          </label>
          <div className="relative">
            <Hash size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="group-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-base pl-9 bg-white border-slate-300 text-slate-900"
              placeholder="e.g. Frontend Engineers"
              required
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Select Members
            </label>
            <span className="text-2xs font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full">
              {selected.length} selected
            </span>
          </div>

          <div className="max-h-52 overflow-y-auto space-y-1 rounded-xl bg-slate-50 border border-slate-200 p-2">
            {eligible.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No other team members found</p>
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
          <Button variant="primary" size="sm" type="submit" isLoading={isLoading} id="create-group-submit">
            Create Group
          </Button>
        </div>
      </form>
    </Modal>
  );
}
