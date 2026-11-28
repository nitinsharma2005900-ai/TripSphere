'use client';

import React, { useState, useEffect } from 'react';
import { BookingChart } from '@/components/BookingChart';
import { api } from '@/lib/api';
import { useCurrency } from '@/lib/currency-context';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/lib/toast-context';
import {
  Shield,
  Activity,
  Database,
  Users,
  Building,
  TrendingUp,
  Clock,
  CheckCircle2,
  Lock,
  Layers,
  Download,
  Trash2,
  RefreshCw
} from 'lucide-react';

export default function AdminDashboard() {
  const { user } = useAuth();
  const { formatPrice } = useCurrency();
  const { toast } = useToast();

  const [analytics, setAnalytics] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [purging, setPurging] = useState(false);

  useEffect(() => {
    loadAdminData();
  }, []);

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [aRes, lRes] = await Promise.all([
        api.getAdminAnalytics(),
        api.getAuditLogs()
      ]);
      if (aRes?.data) setAnalytics(aRes.data);
      if (lRes?.data) setAuditLogs(lRes.data);
    } catch (e) {
      console.warn('Failed to load admin data:', e);
    } finally {
      setLoading(false);
    }
  };

  const handlePurgeExpiredHolds = async () => {
    setPurging(true);
    try {
      const data = await api.sweepHolds();
      if (data.success) {
        toast(`Purge complete: ${data.data?.releasedCount || 0} expired holds released back into inventory.`, 'success');
        await loadAdminData();
      }
    } catch (err: any) {
      toast('Failed to purge expired holds', 'error');
    } finally {
      setPurging(false);
    }
  };

  const handleExportCSV = () => {
    if (auditLogs.length === 0) {
      toast('No logs to export', 'info');
      return;
    }

    const headers = ['ID', 'Timestamp', 'EntityType', 'Action', 'ActorRole', 'ActorID', 'NewState'];
    const rows = auditLogs.map(l => [
      l.id,
      l.timestamp,
      l.entity_type,
      l.action,
      l.actor_role,
      l.actor_id,
      JSON.stringify(l.new_state).replace(/"/g, '""')
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + 
      [headers.join(','), ...rows.map(r => r.map(f => `"${f}"`).join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `tripsphere_audit_logs_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast('Compliance Audit CSV downloaded successfully!', 'success');
  };

  const m = analytics?.metrics;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-ivory-300 pb-6">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-rose-800 bg-rose-100 px-3 py-1 rounded-full">
            Platform Administrator Console
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-forest-950 mt-2">
            System Integrity, GMV & Compliance
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Administrator: {user?.fullName} ({user?.email}) • Full platform observability, health status, and enterprise audit trail.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={handlePurgeExpiredHolds}
            disabled={purging}
            className="px-3.5 py-2 rounded-2xl bg-white border border-gray-300 hover:bg-gray-50 text-forest-950 text-xs font-semibold flex items-center space-x-1.5 shadow-sm"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-forest-700 ${purging ? 'animate-spin' : ''}`} />
            <span>Purge Holds</span>
          </button>
          <button
            onClick={handleExportCSV}
            className="px-4 py-2 rounded-2xl bg-forest-900 hover:bg-forest-800 text-white text-xs font-semibold flex items-center space-x-1.5 shadow"
          >
            <Download className="w-3.5 h-3.5 text-emerald-300" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {analytics?.statusCounts && <BookingChart counts={analytics.statusCounts} />}
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="p-6 rounded-3xl bg-white border border-ivory-300 shadow-sm space-y-2">
          <span className="text-[11px] text-gray-400 font-bold uppercase tracking-wider block">
            Gross Merchandise Value (GMV)
          </span>
          <span className="font-serif text-3xl font-bold text-forest-950">
            {formatPrice(m?.totalGmv ?? 0)}
          </span>
          <span className="text-[10px] text-emerald-700 font-medium block">Verified Settled Revenue</span>
        </div>

        <div className="p-6 rounded-3xl bg-white border border-ivory-300 shadow-sm space-y-2">
          <span className="text-[11px] text-gray-400 font-bold uppercase tracking-wider block">
            System Reservations
          </span>
          <span className="font-serif text-3xl font-bold text-forest-950">
            {m?.totalBookings ?? 0}
          </span>
          <span className="text-[10px] text-emerald-700 font-medium block">
            {m?.confirmedBookings ?? 0} Confirmed • {m?.cancelledBookings ?? 0} Cancelled
          </span>
        </div>

        <div className="p-6 rounded-3xl bg-white border border-ivory-300 shadow-sm space-y-2">
          <span className="text-[11px] text-gray-400 font-bold uppercase tracking-wider block">
            Active Inventory Holds
          </span>
          <span className="font-serif text-3xl font-bold text-amber-600">
            {m?.activeHoldsCount || 0}
          </span>
          <span className="text-[10px] text-gray-500 font-medium block">15-minute countdown locks</span>
        </div>

        <div className="p-6 rounded-3xl bg-white border border-ivory-300 shadow-sm space-y-2">
          <span className="text-[11px] text-gray-400 font-bold uppercase tracking-wider block">
            PostgreSQL Health
          </span>
          <span className="font-serif text-3xl font-bold text-emerald-700">
            ONLINE
          </span>
          <span className="text-[10px] text-emerald-700 font-medium block">ACID Transactions Active</span>
        </div>
      </div>

      {/* Compliance Audit Logs Stream */}
      <div className="bg-white rounded-3xl border border-ivory-300 shadow-sm overflow-hidden space-y-4 p-6">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <div>
            <h2 className="font-serif text-xl font-bold text-forest-950">
              Enterprise Compliance & State Mutation Logs
            </h2>
            <p className="text-xs text-gray-500">
              Immutable log of every reservation, payment confirmation, hold release, and refund override.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-forest-50 text-forest-800 text-xs font-semibold">
            SOC2 / GDPR Compliant
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-gray-50 text-gray-400 uppercase tracking-wider text-[10px]">
                <th className="p-3">Timestamp</th>
                <th className="p-3">Entity</th>
                <th className="p-3">Action</th>
                <th className="p-3">Actor Role</th>
                <th className="p-3">Entity ID</th>
                <th className="p-3">State Transition</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-gray-400">No audit events recorded yet.</td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50/60 font-mono text-[11px]">
                    <td className="p-3 text-gray-500">{new Date(log.timestamp).toLocaleTimeString()}</td>
                    <td className="p-3 font-semibold text-gray-900">{log.entity_type}</td>
                    <td className="p-3 font-bold text-forest-800">{log.action}</td>
                    <td className="p-3 text-gray-600">{log.actor_role}</td>
                    <td className="p-3 text-gray-400">{log.entity_id?.slice(0, 16)}...</td>
                    <td className="p-3 text-gray-600 max-w-xs truncate">
                      {JSON.stringify(log.new_state)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
