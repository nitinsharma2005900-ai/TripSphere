'use client';
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, X } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
export function NotificationCenter() {
  const { user } = useAuth();
  const client = useQueryClient();
  const notifications = useQuery({ queryKey:['notifications',user?.id], queryFn:() => api.getNotifications().then(r => r.data), enabled:!!user });
  const [items, setItems] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!user) { setItems([]); return; }
    if (open) client.invalidateQueries({queryKey:['notifications',user.id]});
  }, [user, open, client]);
  useEffect(() => { if (notifications.data) setItems(notifications.data); if (notifications.error) setError(notifications.error.message); }, [notifications.data, notifications.error]);
  if (!user) return null;
  return <div className="relative">
    <button aria-label="Notifications" onClick={() => setOpen(!open)} className="p-2 text-forest-900"><Bell size={19} />{items.some(n => !n.read) && <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-terracotta-600" />}</button>
    {open && <section aria-label="Notification center" className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 sm:w-80 top-20 sm:top-10 rounded-2xl bg-white shadow-xl border border-ivory-300 p-4 z-50 max-h-96 overflow-auto">
      <div className="flex justify-between"><h2 className="font-serif font-bold">Notifications</h2><button aria-label="Close notifications" onClick={() => setOpen(false)}><X size={18}/></button></div>
      <p className="text-xs text-gray-500 my-2">Booking updates are delivered here. Email delivery is not configured.</p>
      {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
      {!items.length && !error && <p className="text-sm py-4">No notifications yet.</p>}
      {items.map(n => <button key={n.id} onClick={async () => { try { await api.readNotification(n.id); setItems(items.map(i => i.id === n.id ? {...i, read:true} : i)); } catch(e: any) {setError(e.message);} }} className={`block w-full text-left border-t p-3 text-xs ${n.read ? 'text-gray-500' : 'text-forest-900 bg-forest-50'}`}><strong>{n.title}</strong><p className="mt-1">{n.message}</p><time className="text-gray-400">{new Date(n.created_at).toLocaleString()}</time></button>)}
    </section>}
  </div>;
}
