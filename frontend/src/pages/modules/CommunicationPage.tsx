import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, Eye, Loader2, Mail, Megaphone, MessageSquare, Pencil, Plus, Send, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';
import { useAuthStore } from '../../store/authStore';

export function CommunicationPage() {
  const user = useAuthStore((s) => s.user);
  const canPublish = ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR'].includes(user?.role || '');
  const isAdmin = ['SUPER_ADMIN', 'COLLEGE_ADMIN'].includes(user?.role || '');
  const [tab, setTab] = useState<'notifications' | 'announcements' | 'messages' | 'deliveries'>('notifications');

  const [annOpen, setAnnOpen] = useState(false);
  const [editingAnnId, setEditingAnnId] = useState<string | null>(null);
  const [annForm, setAnnForm] = useState({ title: '', content: '', priority: 'NORMAL' });
  const [annError, setAnnError] = useState('');
  const [viewAnn, setViewAnn] = useState<any | null>(null);
  const [deleteAnnTarget, setDeleteAnnTarget] = useState<any | null>(null);

  const [activeConvId, setActiveConvId] = useState('');
  const [msgText, setMsgText] = useState('');
  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data: institutions } = useQuery({
    queryKey: ['institutions-dd'],
    queryFn: async () => (await api.get('/institutions?limit=50')).data.data,
    enabled: user?.role === 'SUPER_ADMIN',
  });

  const { data: notifData } = useQuery({
    queryKey: ['notifications-page'],
    queryFn: async () => (await api.get('/notifications?limit=50')).data.data,
    enabled: tab === 'notifications',
  });

  const { data: announcements } = useQuery({
    queryKey: ['announcements-page'],
    queryFn: async () => (await api.get('/announcements?limit=50')).data.data,
    enabled: tab === 'announcements',
  });

  const { data: conversations } = useQuery({
    queryKey: ['conversations'],
    queryFn: async () => (await api.get('/conversations')).data.data,
    enabled: tab === 'messages',
  });

  const { data: messages } = useQuery({
    queryKey: ['messages', activeConvId],
    queryFn: async () => (await api.get(`/conversations/${activeConvId}/messages`)).data.data,
    enabled: tab === 'messages' && !!activeConvId,
    refetchInterval: 5000,
  });

  const { data: deliveries } = useQuery({
    queryKey: ['notification-deliveries'],
    queryFn: async () => (await api.get('/notifications/deliveries?limit=50')).data.data,
    enabled: tab === 'deliveries' && isAdmin,
  });

  const saveAnn = useMutation({
    mutationFn: async (payload: Record<string, any>) => {
      if (editingAnnId) {
        return api.put(`/announcements/${editingAnnId}`, payload);
      }
      return api.post('/announcements', payload);
    },
    onSuccess: () => {
      addToast('success', editingAnnId ? 'Announcement updated' : 'Announcement published');
      setAnnOpen(false);
      setEditingAnnId(null);
      setAnnForm({ title: '', content: '', priority: 'NORMAL' });
      setAnnError('');
      setTab('announcements');
      qc.invalidateQueries({ queryKey: ['announcements-page'] });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || 'Failed to publish announcement';
      setAnnError(msg);
      addToast('error', msg);
    },
  });

  const deleteAnn = useMutation({
    mutationFn: async (id: string) => api.delete(`/announcements/${id}`),
    onSuccess: () => {
      addToast('success', 'Announcement deleted');
      setDeleteAnnTarget(null);
      qc.invalidateQueries({ queryKey: ['announcements-page'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Failed to delete announcement'),
  });

  const sendMsg = useMutation({
    mutationFn: async () => api.post('/messages', { conversationId: activeConvId, content: msgText }),
    onSuccess: () => {
      setMsgText('');
      qc.invalidateQueries({ queryKey: ['messages', activeConvId] });
      qc.invalidateQueries({ queryKey: ['conversations'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Failed to send message'),
  });

  const handlePublishSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAnnError('');

    if (annForm.title.trim().length < 2) {
      setAnnError('Announcement title is required.');
      return;
    }
    if (annForm.content.trim().length < 5) {
      setAnnError('Announcement content must be at least 5 characters.');
      return;
    }

    saveAnn.mutate({
      title: annForm.title.trim(),
      content: annForm.content.trim(),
      priority: annForm.priority,
      institutionId: user?.institutionId || institutions?.[0]?._id || undefined,
    });
  };

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Communication &amp; Alerts</h1>
            <p className="text-sm text-[#64748B]">View real-time notifications, direct messages, announcements, and delivery logs.</p>
          </div>
          {canPublish && (
            <button
              type="button"
              onClick={() => {
                setEditingAnnId(null);
                setAnnForm({ title: '', content: '', priority: 'NORMAL' });
                setAnnError('');
                setAnnOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" /> Publish Announcement
            </button>
          )}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          <button type="button" onClick={() => setTab('notifications')} className={`px-4 py-2 rounded-lg text-xs font-semibold border whitespace-nowrap ${tab === 'notifications' ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white border-[#E2E8F0] text-[#64748B]'}`}>
            <Bell className="w-3.5 h-3.5 inline mr-1.5" /> Notifications
          </button>
          <button type="button" onClick={() => setTab('announcements')} className={`px-4 py-2 rounded-lg text-xs font-semibold border whitespace-nowrap ${tab === 'announcements' ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white border-[#E2E8F0] text-[#64748B]'}`}>
            <Megaphone className="w-3.5 h-3.5 inline mr-1.5" /> Announcements
          </button>
          <button type="button" onClick={() => setTab('messages')} className={`px-4 py-2 rounded-lg text-xs font-semibold border whitespace-nowrap ${tab === 'messages' ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white border-[#E2E8F0] text-[#64748B]'}`}>
            <MessageSquare className="w-3.5 h-3.5 inline mr-1.5" /> Direct Messages
          </button>
          {isAdmin && (
            <button type="button" onClick={() => setTab('deliveries')} className={`px-4 py-2 rounded-lg text-xs font-semibold border whitespace-nowrap ${tab === 'deliveries' ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white border-[#E2E8F0] text-[#64748B]'}`}>
              <Mail className="w-3.5 h-3.5 inline mr-1.5" /> Delivery History
            </button>
          )}
        </div>

        {tab === 'messages' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 min-h-[420px]">
            <div className="card-surface p-3 space-y-2">
              <h3 className="text-xs font-semibold uppercase text-[#64748B] px-2">Conversations</h3>
              {(conversations || []).length === 0 ? (
                <p className="text-xs text-[#64748B] p-2">No conversations yet.</p>
              ) : (
                conversations.map((c: any) => (
                  <button
                    type="button"
                    key={c._id}
                    onClick={() => setActiveConvId(c._id)}
                    className={`w-full text-left p-2.5 rounded-lg border text-xs ${activeConvId === c._id ? 'bg-blue-50 border-[#2563EB]' : 'border-[#E2E8F0]'}`}
                  >
                    <p className="font-semibold truncate">{c.subject || 'Direct Conversation'}</p>
                    <p className="text-[#64748B] truncate mt-0.5">{c.lastMessageText || 'No messages yet'}</p>
                  </button>
                ))
              )}
            </div>
            <div className="card-surface md:col-span-2 flex flex-col overflow-hidden">
              {!activeConvId ? (
                <div className="flex-1 flex items-center justify-center text-sm text-[#64748B]">Select a conversation to view messages.</div>
              ) : (
                <>
                  <div className="flex-1 p-4 space-y-2.5 overflow-y-auto max-h-80">
                    {(messages || []).map((m: any) => {
                      const mine = m.senderUserId?._id === user?.id;
                      return (
                        <div key={m._id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                          <div className={`max-w-[75%] px-3 py-2 rounded-xl text-xs ${mine ? 'bg-[#2563EB] text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>
                            <p className="font-semibold text-[10px] opacity-75">{m.senderUserId?.fullName}</p>
                            <p className="mt-0.5">{m.content}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <form onSubmit={(e) => { e.preventDefault(); if (msgText.trim()) sendMsg.mutate(); }} className="p-3 border-t border-[#E2E8F0] flex gap-2">
                    <input value={msgText} onChange={(e) => setMsgText(e.target.value)} placeholder="Type a message..." className="flex-1 px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
                    <button type="submit" disabled={sendMsg.isPending} className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold">
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        ) : tab === 'deliveries' ? (
          <div className="card-surface divide-y divide-[#E2E8F0]">
            {(deliveries || []).length === 0 ? (
              <p className="p-8 text-center text-sm text-[#64748B]">No delivery records yet.</p>
            ) : (
              deliveries.map((d: any) => (
                <div key={d._id} className="p-4 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold uppercase">{d.channel} → {d.recipientAddress}</p>
                    <p className="text-[#64748B] mt-0.5">{d.subject || d.body}</p>
                  </div>
                  <StatusBadge status={d.status} />
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="card-surface divide-y divide-[#E2E8F0] dark:divide-slate-800">
            {tab === 'notifications' ? (
              (notifData?.items || []).length === 0 ? (
                <p className="p-8 text-center text-sm text-[#64748B]">No notifications yet.</p>
              ) : (
                notifData.items.map((n: any) => (
                  <div key={n._id} className="p-4 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">{n.title}</p>
                      <p className="text-xs text-[#64748B] mt-1">{n.message}</p>
                      <p className="text-[11px] text-slate-400 mt-1">{new Date(n.createdAt).toLocaleString()}</p>
                    </div>
                    <StatusBadge status={n.priority} />
                  </div>
                ))
              )
            ) : (announcements || []).length === 0 ? (
              <p className="p-8 text-center text-sm text-[#64748B]">No announcements published.</p>
            ) : (
              announcements.map((a: any) => (
                <div key={a._id} className="p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold">{a.title}</p>
                      <StatusBadge status={a.priority} />
                    </div>
                    <p className="text-xs text-[#64748B] mt-1 line-clamp-2">{a.content}</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      By {a.publishedByUserId?.fullName || 'Staff'} • {new Date(a.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button type="button" onClick={() => setViewAnn(a)} className="p-1.5 rounded-lg text-[#2563EB] hover:bg-blue-50" title="View Announcement" aria-label="View Announcement">
                      <Eye className="w-4 h-4" />
                    </button>
                    {canPublish && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAnnId(a._id);
                          setAnnForm({ title: a.title, content: a.content, priority: a.priority || 'NORMAL' });
                          setAnnError('');
                          setAnnOpen(true);
                        }}
                        className="p-1.5 rounded-lg text-[#475569] hover:bg-slate-100"
                        title="Edit Announcement"
                        aria-label="Edit Announcement"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    )}
                    {['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'].includes(user?.role || '') && (
                      <button type="button" onClick={() => setDeleteAnnTarget(a)} className="p-1.5 rounded-lg text-[#DC2626] hover:bg-red-50" title="Delete Announcement" aria-label="Delete Announcement">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Publish / Edit Announcement Modal */}
        <Modal
          open={annOpen}
          onClose={() => { setAnnOpen(false); setEditingAnnId(null); setAnnError(''); }}
          title={editingAnnId ? 'Edit Announcement' : 'Publish Announcement'}
          maxWidth="max-w-lg"
        >
          <form onSubmit={handlePublishSubmit} noValidate className="space-y-4">
            {annError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">
                {annError}
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold mb-1.5">Title *</label>
              <input
                required
                placeholder="Announcement Title"
                value={annForm.title}
                onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Priority</label>
              <select
                value={annForm.priority}
                onChange={(e) => setAnnForm({ ...annForm, priority: e.target.value })}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                <option value="NORMAL">Normal</option>
                <option value="IMPORTANT">Important</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Message *</label>
              <textarea
                required
                rows={4}
                placeholder="Announcement content..."
                value={annForm.content}
                onChange={(e) => setAnnForm({ ...annForm, content: e.target.value })}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>
            <div className="flex justify-end gap-3 pt-3 border-t border-[#E2E8F0]">
              <button type="button" onClick={() => { setAnnOpen(false); setEditingAnnId(null); setAnnError(''); }} className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm">
                Cancel
              </button>
              <button
                type="submit"
                disabled={saveAnn.isPending}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-sm disabled:opacity-60"
              >
                {saveAnn.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingAnnId ? 'Save Changes' : 'Publish'}
              </button>
            </div>
          </form>
        </Modal>

        {/* View Announcement Modal */}
        <Modal open={Boolean(viewAnn)} onClose={() => setViewAnn(null)} title="Announcement Details" maxWidth="max-w-lg">
          {viewAnn && (
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base">{viewAnn.title}</h3>
                <StatusBadge status={viewAnn.priority} />
              </div>
              <p className="text-xs text-[#64748B]">
                Published by {viewAnn.publishedByUserId?.fullName || 'Staff'} on {new Date(viewAnn.createdAt).toLocaleString()}
              </p>
              <p className="text-[#475569] whitespace-pre-line pt-2 border-t border-[#E2E8F0]">{viewAnn.content}</p>
              <div className="flex justify-end pt-3 border-t border-[#E2E8F0]">
                <button type="button" onClick={() => setViewAnn(null)} className="px-4 py-2 rounded-lg bg-[#0F172A] text-white text-sm font-semibold">Close</button>
              </div>
            </div>
          )}
        </Modal>

        {/* Delete Announcement Confirmation */}
        <ConfirmDialog
          open={Boolean(deleteAnnTarget)}
          title="Delete Announcement"
          message={`Are you sure you want to delete "${deleteAnnTarget?.title || ''}"?`}
          isLoading={deleteAnn.isPending}
          onConfirm={() => deleteAnnTarget && deleteAnn.mutate(deleteAnnTarget._id)}
          onCancel={() => setDeleteAnnTarget(null)}
        />
      </div>
    </DashboardLayout>
  );
}
