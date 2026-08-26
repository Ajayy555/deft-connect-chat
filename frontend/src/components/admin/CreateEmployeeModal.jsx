import { useState } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import { createUser } from '../../api/user.api';

export default function CreateEmployeeModal({ isOpen, onClose, onCreated }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'Employee' });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const reset = () => {
    setForm({ name: '', email: '', password: '', role: 'Employee' });
    setError('');
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const res = await createUser(form);
      onCreated(res.data.data);
      handleClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create employee');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Create New Team Member">
      <form onSubmit={handleSubmit} className="space-y-4" id="create-employee-form">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="emp-name">
            Full Name
          </label>
          <input
            id="emp-name"
            type="text"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="input-base bg-white border-slate-300 text-slate-900"
            placeholder="e.g. Sarah Connor"
            required
            minLength={2}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="emp-email">
            Work Email
          </label>
          <input
            id="emp-email"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="input-base bg-white border-slate-300 text-slate-900"
            placeholder="sarah@company.com"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="emp-password">
            Initial Password
          </label>
          <input
            id="emp-password"
            type="password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="input-base bg-white border-slate-300 text-slate-900"
            placeholder="Min 8 chars, 1 uppercase, 1 number"
            required
            minLength={8}
          />
          <p className="text-2xs text-slate-400 mt-1">Must contain at least 1 uppercase letter and 1 number.</p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="emp-role">
            Assigned Role
          </label>
          <select
            id="emp-role"
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="input-base bg-white border-slate-300 text-slate-900 cursor-pointer"
          >
            <option value="Employee">Employee (Standard Access)</option>
            <option value="Admin">Admin (Full Administrative Access)</option>
          </select>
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
          <Button variant="primary" size="sm" type="submit" isLoading={isLoading} id="create-employee-submit">
            Create Account
          </Button>
        </div>
      </form>
    </Modal>
  );
}
