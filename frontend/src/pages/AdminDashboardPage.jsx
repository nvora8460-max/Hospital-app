import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CalendarDays, Stethoscope, TrendingDown, Users } from 'lucide-react';
import api from '../api/client';
import StatusBadge from '../components/StatusBadge';

const PIE_COLORS = ['#0284c7', '#0d9488', '#10b981', '#f43f5e', '#f59e0b'];

export default function AdminDashboardPage() {
  const [report, setReport] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = statusFilter ? `?status=${statusFilter}` : '';
      const [repRes, apptRes] = await Promise.all([
        api.get('/reports/overview?days=30'),
        api.get(`/appointments${qs}`),
      ]);
      setReport(repRes.data);
      setAppointments(apptRes.data.appointments || []);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusChange = async (id, status) => {
    await api.patch(`/appointments/${id}/status`, { status });
    await loadData();
  };

  const handleCancel = async (id) => {
    await api.patch(`/appointments/${id}/cancel`, { reason: 'Cancelled by reception/admin' });
    await loadData();
  };

  if (loading && !report) {
    return <div className="py-12 text-center text-slate-500">Loading analytics dashboard...</div>;
  }

  const s = report?.summary || {};

  const kpis = [
    { label: 'Total Appointments', value: s.totalAppointments ?? 0, icon: CalendarDays, color: 'text-teal-700 bg-teal-50' },
    { label: 'Active Doctors', value: s.activeDoctors ?? 0, icon: Stethoscope, color: 'text-sky-700 bg-sky-50' },
    { label: 'Registered Patients', value: s.totalPatients ?? 0, icon: Users, color: 'text-indigo-700 bg-indigo-50' },
    {
      label: 'Cancel / No-Show Rate',
      value: `${s.cancellationRate ?? 0}% / ${s.noShowRate ?? 0}%`,
      icon: TrendingDown,
      color: 'text-rose-700 bg-rose-50',
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Hospital Analytics & Operations</h1>
        <p className="text-sm text-slate-500">
          Daily appointment volume, doctor utilization, department load, and cancellation metrics
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <div key={k.label} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex items-center gap-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${k.color}`}>
              <k.icon className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">{k.label}</p>
              <p className="text-xl font-bold text-slate-900 mt-0.5">{k.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-4">Appointments Per Day</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={report?.appointmentsPerDay || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="total" name="Total" stroke="#0f766e" strokeWidth={2} />
                <Line type="monotone" dataKey="completed" name="Completed" stroke="#10b981" strokeWidth={2} />
                <Line type="monotone" dataKey="cancelled" name="Cancelled" stroke="#f43f5e" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-4">Appointments Per Department</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report?.appointmentsPerDepartment || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="total" name="Total" fill="#0d9488" radius={[6, 6, 0, 0]} />
                <Bar dataKey="completed" name="Completed" fill="#0284c7" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-4">Appointments Per Doctor</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report?.appointmentsPerDoctor || []} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="total" name="Appointments" fill="#0f766e" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-4">Status Breakdown</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={(report?.statusBreakdown || []).filter((x) => x.value > 0)}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={85}
                  label
                >
                  {(report?.statusBreakdown || []).map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">All Appointments</h2>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
          >
            <option value="">All Statuses</option>
            <option value="booked">Booked</option>
            <option value="confirmed">Confirmed</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
            <option value="no-show">No-Show</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Date & Time</th>
                <th className="px-3 py-2.5 font-semibold">Patient</th>
                <th className="px-3 py-2.5 font-semibold">Doctor</th>
                <th className="px-3 py-2.5 font-semibold">Type</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
                <th className="px-3 py-2.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {appointments.map((a) => (
                <tr key={a._id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-medium text-slate-900">
                    {a.date} • {a.startTime}
                  </td>
                  <td className="px-3 py-2.5 text-slate-700">{a.patient?.name}</td>
                  <td className="px-3 py-2.5 text-slate-700">
                    Dr. {a.doctor?.user?.name}
                    <span className="block text-[11px] text-slate-400">{a.doctor?.department?.name}</span>
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">{a.isWalkIn ? 'Walk-in' : 'Online'}</td>
                  <td className="px-3 py-2.5">
                    <StatusBadge status={a.status} />
                  </td>
                  <td className="px-3 py-2.5 text-right space-x-2">
                    {a.status === 'booked' && (
                      <button
                        onClick={() => handleStatusChange(a._id, 'confirmed')}
                        className="text-teal-700 font-semibold hover:underline"
                      >
                        Confirm
                      </button>
                    )}
                    {['booked', 'confirmed'].includes(a.status) && (
                      <button
                        onClick={() => handleCancel(a._id)}
                        className="text-rose-600 font-semibold hover:underline"
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
