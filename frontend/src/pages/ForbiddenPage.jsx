import { useNavigate } from 'react-router-dom';
import { ShieldOff, ArrowLeft } from 'lucide-react';
import Button from '../components/common/Button';

export default function ForbiddenPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-6 p-4 select-none">
      {/* Icon */}
      <div className="w-20 h-20 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center shadow-xs">
        <ShieldOff size={36} className="text-red-600" />
      </div>

      {/* Text */}
      <div className="text-center max-w-sm">
        <h1 className="text-4xl font-extrabold text-slate-900 mb-1 tracking-tight">403</h1>
        <p className="text-lg font-bold text-slate-800 mb-2">Access Forbidden</p>
        <p className="text-sm text-slate-500 leading-relaxed">
          You don't have administrative permission to view this section.
          This area is restricted to administrators only.
        </p>
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <Button variant="secondary" size="md" onClick={() => navigate(-1)} id="forbidden-back-btn">
          <ArrowLeft size={15} />
          <span>Go Back</span>
        </Button>
        <Button variant="primary" size="md" onClick={() => navigate('/chat')} id="forbidden-chat-btn">
          <span>Return to Chat</span>
        </Button>
      </div>
    </div>
  );
}
