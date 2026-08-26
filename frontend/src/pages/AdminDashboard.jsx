import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, MessageSquare, ShieldCheck, Plus, ArrowLeft, RefreshCw } from 'lucide-react';
import useAuthStore from '../store/authStore';
import useChatStore from '../store/chatStore';
import { getUsers } from '../api/user.api';
import EmployeeTable from '../components/admin/EmployeeTable';
import CreateEmployeeModal from '../components/admin/CreateEmployeeModal';
import CreateGroupModal from '../components/admin/CreateGroupModal';
import Button from '../components/common/Button';
import Avatar from '../components/common/Avatar';

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { upsertConversation, setUsers } = useChatStore();
  const [users, setLocalUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateEmployee, setShowCreateEmployee] = useState(false);
  const [showCreateGroup, setShowCreateGroup] = useState(false);

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      const res = await getUsers();
      setLocalUsers(res.data.data);
      setUsers(res.data.data);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const stats = [
    {
      label: 'Total Users',
      value: users.length,
      icon: Users,
      color: 'text-teal-600',
      bg: 'bg-teal-50 border-teal-200/70',
    },
    {
      label: 'Online Now',
      value: users.filter((u) => u.isOnline).length,
      icon: MessageSquare,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50 border-emerald-200/70',
    },
    {
      label: 'Admins',
      value: users.filter((u) => u.role === 'Admin').length,
      icon: ShieldCheck,
      color: 'text-amber-600',
      bg: 'bg-amber-50 border-amber-200/70',
    },
  ];

  return (
    <div className="flex flex-col h-full bg-slate-50">
      {/* Top bar */}
      <header className="flex items-center gap-4 px-6 py-4 border-b border-slate-200 bg-white shadow-2xs">
        <div className="flex items-center gap-3 flex-1">
          <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center text-teal-600 shadow-2xs">
            <ShieldCheck size={20} />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900">Admin Portal</h1>
            <p className="text-2xs text-slate-500">Employee & team management</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate('/chat')}
            id="goto-chat-btn"
          >
            <ArrowLeft size={14} />
            <span>Open Chat</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowCreateGroup(true)}
            id="admin-create-group-btn"
          >
            <Plus size={14} />
            <span>New Group</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setShowCreateEmployee(true)}
            id="admin-create-employee-btn"
          >
            <Plus size={14} />
            <span>Add Employee</span>
          </Button>
        </div>

        <div className="pl-2 border-l border-slate-200">
          <Avatar user={user} size="sm" showOnline />
        </div>
      </header>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6 max-w-7xl w-full mx-auto">
        {/* Stats cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {stats.map((s) => (
            <div key={s.label} className="bg-white border border-slate-200/80 rounded-2xl p-4.5 flex items-center gap-4 shadow-sm">
              <div className={`w-12 h-12 rounded-xl border flex items-center justify-center flex-shrink-0 ${s.bg}`}>
                <s.icon size={22} className={s.color} />
              </div>
              <div>
                <p className="text-2xs text-slate-500 uppercase tracking-wider font-bold">{s.label}</p>
                <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
                  {isLoading ? '—' : s.value}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Employee table card */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Employees & Team Members</h2>
              <p className="text-xs text-slate-500 mt-0.5">Manage user access, roles, and status</p>
            </div>
            <button
              onClick={fetchUsers}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              title="Refresh users"
            >
              <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
            </button>
          </div>
          <EmployeeTable users={users} onRefresh={fetchUsers} />
        </div>
      </div>

      {/* Modals */}
      <CreateEmployeeModal
        isOpen={showCreateEmployee}
        onClose={() => setShowCreateEmployee(false)}
        onCreated={() => {
          fetchUsers();
          setShowCreateEmployee(false);
        }}
      />
      <CreateGroupModal
        isOpen={showCreateGroup}
        onClose={() => setShowCreateGroup(false)}
        onCreated={(conv) => {
          upsertConversation(conv);
          setShowCreateGroup(false);
          navigate('/chat');
        }}
      />
    </div>
  );
}
