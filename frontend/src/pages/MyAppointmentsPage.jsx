import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { format } from 'date-fns';
import { AlertCircle, Bell, Calendar, CheckCircle2, Clock, FileDown, RefreshCw, X } from 'lucide-react';
import api from '../api/client';
import StatusBadge from '../components/StatusBadge';
import SlotPicker from '../components/SlotPicker';

export default function MyAppointmentsPage() {
  const location = useLocation();
  const [appointments, setAppointments] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [tab, setTab] = useState('upcoming');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(location.state?.bookedSuccess || '');
  const [error, setError] = useState('');

  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [newDate, setNewDate] = useState(new Date(Date.now() + 86400000));
  const [newSlot, setNewSlot] = useState(null);
  const [busyId, setBusyId] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [apptRes, notifRes] = await Promise.all([
        api.get('/appointments/my'),
        api.get('/reports/notifications/my'),
      ]);
      setAppointments(apptRes.data.appointments || []);
      setNotifications(notifRes.data.notifications || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCancel = async (id) => {
    setError('');
    setFeedback('');
    setBusyId(id);
    try {
      await api.patch(`/appointments/${id}/cancel`, { reason: 'Cancelled by patient' });
      setFeedback('Appointment cancelled and slot released.');
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleReschedule = async () => {
    if (!rescheduleTarget || !newSlot) return;
    setError('');
    setFeedback('');
    setBusyId(rescheduleTarget._id);
    try {
      await api.patch(`/appointments/${rescheduleTarget._id}/reschedule`, {
        date: format(newDate, 'yyyy-MM-dd'),
        startTime: newSlot.startTime,
        tzOffsetMinutes: new Date().getTimezoneOffset(),
      });
      setFeedback(`Rescheduled to ${format(newDate, 'yyyy-MM-dd')} at ${newSlot.startTime}.`);
      setRescheduleTarget(null);
      setNewSlot(null);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  };

  const downloadPdf = async (prescriptionId) => {
    try {
      const res = await api.get(`/prescriptions/${prescriptionId}/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `prescription-${prescriptionId}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  };

  const filtered = appointments.filter((a) =>
    tab === 'upcoming'
      ? ['booked', 'confirmed'].includes(a.status)
      : ['completed', 'cancelled', 'no-show'].includes(a.status)
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Appointments</h1>
          <p className="text-sm text-slate-500">Track upcoming visits, reschedule, or download prescriptions</p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800"
        >
          Book New Appointment
        </Link>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {feedback}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="flex gap-2 border-b border-slate-200">
        {['upcoming', 'past'].map((key) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 capitalize transition-colors ${
              tab === key
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {key} Visits
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-12 text-center text-slate-500">Loading appointments...</div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
          No {tab} appointments found.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((appt) => (
            <div
              key={appt._id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="font-bold text-slate-900">
                    Dr. {appt.doctor?.user?.name || 'Doctor'}
                  </h2>
                  <StatusBadge status={appt.status} />
                  {appt.isWalkIn && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-medium">
                      Walk-in
                    </span>
                  )}
                </div>
                <p className="text-xs text-teal-700 font-medium">
                  {appt.doctor?.specialization} • {appt.doctor?.department?.name}
                </p>
                <div className="flex flex-wrap gap-4 text-xs text-slate-600 pt-1">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    {appt.date}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    {appt.startTime} – {appt.endTime}
                  </span>
                </div>
                {appt.reason && (
                  <p className="text-xs text-slate-500">Reason: {appt.reason}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {['booked', 'confirmed'].includes(appt.status) && (
                  <>
                    <button
                      onClick={() => {
                        setRescheduleTarget(appt);
                        setNewSlot(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Reschedule
                    </button>
                    <button
                      disabled={busyId === appt._id}
                      onClick={() => handleCancel(appt._id)}
                      className="px-3 py-2 rounded-lg border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  </>
                )}

                {appt.prescription && (
                  <button
                    onClick={() => downloadPdf(appt.prescription._id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    Prescription PDF
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {notifications.length > 0 && (
        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-teal-700" />
            <h2 className="text-sm font-bold text-slate-900">Recent Notifications & Reminders</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {notifications.slice(0, 5).map((n) => (
              <div key={n._id} className="py-2.5 flex items-start justify-between gap-4 text-xs">
                <div>
                  <p className="font-semibold text-slate-800">{n.subject}</p>
                  <p className="text-slate-500 mt-0.5 line-clamp-1">{n.message}</p>
                </div>
                <span className="text-slate-400 shrink-0">
                  {new Date(n.createdAt).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                Reschedule with Dr. {rescheduleTarget.doctor?.user?.name}
              </h3>
              <button
                onClick={() => setRescheduleTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <SlotPicker
              doctorId={rescheduleTarget.doctor?._id}
              selectedDate={newDate}
              onDateChange={setNewDate}
              selectedSlot={newSlot}
              onSlotSelect={setNewSlot}
            />

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
              <button
                onClick={() => setRescheduleTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
              >
                Close
              </button>
              <button
                disabled={!newSlot || busyId === rescheduleTarget._id}
                onClick={handleReschedule}
                className="px-5 py-2 rounded-lg bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 disabled:opacity-50"
              >
                {busyId === rescheduleTarget._id ? 'Updating...' : 'Confirm New Slot'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

