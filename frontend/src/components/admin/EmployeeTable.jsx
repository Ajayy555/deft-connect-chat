import { useState, useMemo } from 'react';
import { Trash2, Search, ChevronUp, ChevronDown, ShieldCheck, User } from 'lucide-react';
import Avatar from '../common/Avatar';
import ConfirmDialog from '../common/ConfirmDialog';
import { deleteUser } from '../../api/user.api';
import useAuthStore from '../../store/authStore';

export default function EmployeeTable({ users, onRefresh }) {
  const { user: me } = useAuthStore();
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState('createdAt');
  const [sortDir, setSortDir] = useState('desc');
  const [confirmId, setConfirmId] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleSort = (key) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const SortIcon = ({ col }) => {
    if (sortKey !== col) return <ChevronUp size={12} className="text-slate-300" />;
    return sortDir === 'asc' ? (
      <ChevronUp size={12} className="text-teal-600" />
    ) : (
      <ChevronDown size={12} className="text-teal-600" />
    );
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return users
      .filter((u) => !q || u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q))
      .sort((a, b) => {
        const va = a[sortKey] ?? '';
        const vb = b[sortKey] ?? '';
        const cmp = String(va).localeCompare(String(vb));
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [users, search, sortKey, sortDir]);

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await deleteUser(confirmId);
      onRefresh();
    } catch (err) {
      console.error(err);
    } finally {
      setIsDeleting(false);
      setConfirmId(null);
    }
  };

  return (
    <>
      {/* Search box */}
      <div className="relative mb-4">
        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search team members by name or email…"
          className="input-base pl-10 bg-slate-50 border-slate-200 text-slate-900 focus:bg-white"
          id="employee-search"
        />
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200/90 shadow-2xs">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3">
                <button
                  type="button"
                  className="flex items-center gap-1.5 cursor-pointer font-bold"
                  onClick={() => handleSort('name')}
                >
                  <span>Name</span> <SortIcon col="name" />
                </button>
              </th>
              <th className="px-4 py-3 hidden md:table-cell">
                <button
                  type="button"
                  className="flex items-center gap-1.5 cursor-pointer font-bold"
                  onClick={() => handleSort('email')}
                >
                  <span>Email</span> <SortIcon col="email" />
                </button>
              </th>
              <th className="px-4 py-3">
                <button
                  type="button"
                  className="flex items-center gap-1.5 cursor-pointer font-bold"
                  onClick={() => handleSort('role')}
                >
                  <span>Role</span> <SortIcon col="role" />
                </button>
              </th>
              <th className="px-4 py-3 hidden lg:table-cell font-bold">Status</th>
              <th className="px-4 py-3 text-right font-bold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-slate-400 text-sm">
                  No matching employees found
                </td>
              </tr>
            ) : (
              filtered.map((u) => (
                <tr key={u._id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <Avatar user={u} size="sm" showOnline />
                      <span className="font-semibold text-slate-900 truncate max-w-[160px]">
                        {u.name}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-slate-600 hidden md:table-cell truncate max-w-[200px]">
                    {u.email}
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={[
                        'inline-flex items-center gap-1 text-2xs font-bold px-2.5 py-0.5 rounded-full border',
                        u.role === 'Admin'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-slate-100 text-slate-700 border-slate-200',
                      ].join(' ')}
                    >
                      {u.role === 'Admin' ? <ShieldCheck size={11} /> : <User size={11} />}
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 hidden lg:table-cell">
                    <span
                      className={`text-xs font-semibold flex items-center gap-1.5 ${
                        u.isOnline ? 'text-emerald-600' : 'text-slate-400'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          u.isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'
                        }`}
                      />
                      {u.isOnline ? 'Online' : 'Offline'}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    {u._id !== me?._id && (
                      <button
                        type="button"
                        onClick={() => setConfirmId(u._id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        title={`Delete ${u.name}`}
                        id={`delete-user-${u._id}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Confirm dialog */}
      <ConfirmDialog
        isOpen={!!confirmId}
        onClose={() => setConfirmId(null)}
        onConfirm={handleDelete}
        title="Delete Employee"
        message="This will permanently delete this employee account and remove them from all team conversations. This action cannot be undone."
        confirmLabel="Delete Account"
        danger
        isLoading={isDeleting}
      />
    </>
  );
}
