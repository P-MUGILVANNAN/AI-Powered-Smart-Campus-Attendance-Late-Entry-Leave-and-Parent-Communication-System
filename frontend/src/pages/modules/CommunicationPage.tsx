import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, Mail, Megaphone, MessageSquare, Plus, Send } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Modal } from '../../components/ui/Modal';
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
  const [annForm, setAnnForm] = useState({ title: '', content: '', priority: 'NORMAL' });
  const [activeConvId, setActiveConvId] = useState('');
  const [msgText, setMsgText] = useState('');
  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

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

  const publishAnn = useMutation({
    mutationFn: async (payload: typeof annForm) => api.post('/announcements', payload),
    onSuccess: () => {
      addToast('success', 'Announcement published');
      setAnnOpen(false);
      setAnnForm({ title: '', content: '', priority: 'NORMAL' });
      qc.invalidateQueries({ queryKey: ['announcements-page'] });
    },
  });

  const sendMsg = useMutation({
    mutationFn: async () => api.post('/messages', { conversationId: activeConvId, content: msgText }),
    onSuccess: () => {
      setMsgText('');
      qc.invalidateQueries({ queryKey: ['messages', activeConvId] });
      qc.invalidateQueries({ queryKey: ['conversations'] });
    },
  });

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Communication & Alerts</h1>
            <p className="text-sm text-[#64748B]">View real-time notifications, direct messages, announcements, and delivery logs.</p>
          </div>
          {canPublish && (
            <button onClick={() => setAnnOpen(true)} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold">
              <Plus className="w-4 h-4" /> Publish Announcement
            </button>
          )}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          <button onClick={() => setTab('notifications')} className={`px-4 py-2 rounded-lg text-xs font-semibold border whitespace-nowrap ${tab === 'notifications' ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white border-[#E2E8F0] text-[#64748B]'}`}>
            <Bell className="w-3.5 h-3.5 inline mr-1.5" /> Notifications
          </button>
          <button onClick={() => setTab('announcements')} className={`px-4 py-2 rounded-lg text-xs font-semibold border whitespace-nowrap ${tab === 'announcements' ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white border-[#E2E8F0] text-[#64748B]'}`}>
            <Megaphone className="w-3.5 h-3.5 inline mr-1.5" /> Announcements
          </button>
          <button onClick={() => setTab('messages')} className={`px-4 py-2 rounded-lg text-xs font-semibold border whitespace-nowrap ${tab === 'messages' ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white border-[#E2E8F0] text-[#64748B]'}`}>
            <MessageSquare className="w-3.5 h-3.5 inline mr-1.5" /> Direct Messages
          </button>
          {isAdmin && (
            <button onClick={() => setTab('deliveries')} className={`px-4 py-2 rounded-lg text-xs font-semibold border whitespace-nowrap ${tab === 'deliveries' ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white border-[#E2E8F0] text-[#64748B]'}`}>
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
                    <button type="submit" className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold">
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
                  <div>
                    <p className="text-sm font-semibold">{a.title}</p>
                    <p className="text-xs text-[#64748B] mt-1">{a.content}</p>
                    <p className="text-[11px] text-slate-400 mt-1">By {a.publishedByUserId?.fullName} • {new Date(a.createdAt).toLocaleString()}</p>
                  </div>
                  <StatusBadge status={a.priority} />
                </div>
              ))
            )}
          </div>
        )}

        <Modal open={annOpen} onClose={() => setAnnOpen(false)} title="Publish Announcement">
          <form onSubmit={(e) => { e.preventDefault(); publishAnn.mutate(annForm); }} className="space-y-3">
            <input required placeholder="Title *" value={annForm.title} onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <select value={annForm.priority} onChange={(e) => setAnnForm({ ...annForm, priority: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
              <option value="NORMAL">Normal</option>
              <option value="IMPORTANT">Important</option>
              <option value="URGENT">Urgent</option>
            </select>
            <textarea required rows={4} placeholder="Announcement content *" value={annForm.content} onChange={(e) => setAnnForm({ ...annForm, content: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <button type="submit" className="w-full py-2.5 rounded-lg bg-[#2563EB] text-white font-semibold text-sm">Publish</button>
          </form>
        </Modal>
      </div>
    </DashboardLayout>
  );
}
