import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useToastStore } from '../../components/ui/Toast';

export function ProfilePage() {
  const user = useAuthStore((s) => s.user);
  const addToast = useToastStore((s) => s.addToast);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const { data: loginHistory } = useQuery({
    queryKey: ['login-history'],
    queryFn: async () => (await api.get('/auth/login-history')).data.data,
  });

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword });
      addToast('success', 'Password changed successfully');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err: any) {
      addToast('error', err?.response?.data?.message || 'Password change failed');
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-3xl space-y-6">
        <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">My Profile & Security</h1>

        <div className="card-surface p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div><p className="text-xs text-[#64748B]">Full Name</p><p className="font-semibold">{user?.fullName}</p></div>
          <div><p className="text-xs text-[#64748B]">Email</p><p className="font-semibold">{user?.email}</p></div>
          <div><p className="text-xs text-[#64748B]">Primary Role</p><p className="font-semibold">{user?.role}</p></div>
          <div><p className="text-xs text-[#64748B]">Institutional ID</p><p className="font-semibold">{user?.institutionalId || '-'}</p></div>
        </div>

        <form onSubmit={handleChangePassword} className="card-surface p-5 space-y-3">
          <h3 className="text-sm font-semibold">Change Password</h3>
          <input required type="password" placeholder="Current Password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
          <input required type="password" placeholder="New Password (min 8 chars, 1 uppercase, 1 number)" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold">Update Password</button>
        </form>

        <div className="card-surface p-5">
          <h3 className="text-sm font-semibold mb-3">Recent Login Activity</h3>
          <div className="space-y-2 text-xs">
            {(loginHistory || []).map((h: any) => (
              <div key={h._id} className="p-2.5 rounded border border-[#E2E8F0] flex justify-between">
                <span>{new Date(h.createdAt).toLocaleString()} • {h.ipAddress || 'local'}</span>
                <StatusBadge status={h.status} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
