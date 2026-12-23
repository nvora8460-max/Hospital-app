import { useEffect, useState } from 'react';
import { AlertCircle, CalendarOff, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import api from '../api/client';

const DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const DEFAULT_WEEK = DAYS.map((_, idx) => ({
  dayOfWeek: idx,
  startTime: '09:00',
  endTime: '17:00',
  breaks: [{ startTime: '13:00', endTime: '14:00' }],
  isActive: idx >= 1 && idx <= 5,
}));

export default function DoctorAvailabilityPage() {
  const [schedule, setSchedule] = useState(DEFAULT_WEEK);
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const [leaveDate, setLeaveDate] = useState('');
  const [leaveType, setLeaveType] = useState('full-day');
  const [leaveStart, setLeaveStart] = useState('14:00');
  const [leaveEnd, setLeaveEnd] = useState('17:00');
  const [leaveReason, setLeaveReason] = useState('');

  const loadAvailability = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/availability/me');
      const byDay = new Map((data.schedule || []).map((d) => [d.dayOfWeek, d]));
      setSchedule(
        DAYS.map((_, idx) => {
          const existing = byDay.get(idx);
          return existing
            ? {
                dayOfWeek: idx,
                startTime: existing.startTime,
                endTime: existing.endTime,
                breaks: existing.breaks || [],
                isActive: existing.isActive,
              }
            : DEFAULT_WEEK[idx];
        })
      );
      setLeaves(data.leaves || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAvailability();
  }, []);

  const updateDay = (dayIdx, field, value) => {
    setSchedule((prev) =>
      prev.map((d) => (d.dayOfWeek === dayIdx ? { ...d, [field]: value } : d))
    );
  };

  const updateBreak = (dayIdx, field, value) => {
    setSchedule((prev) =>
      prev.map((d) => {
        if (d.dayOfWeek !== dayIdx) return d;
        const firstBreak = d.breaks?.[0] || { startTime: '13:00', endTime: '14:00' };
        return { ...d, breaks: [{ ...firstBreak, [field]: value }] };
      })
    );
  };

  const saveSchedule = async () => {
    setError('');
    setFeedback('');
    setSaving(true);
    try {
      await api.put('/availability/me', { schedule });
      setFeedback('Weekly availability schedule updated.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const addLeave = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await api.post('/availability/leaves', {
        date: leaveDate,
        type: leaveType,
        startTime: leaveType === 'partial' ? leaveStart : undefined,
        endTime: leaveType === 'partial' ? leaveEnd : undefined,
        reason: leaveReason,
      });
      setLeaveDate('');
      setLeaveReason('');
      setFeedback('Leave exception added.');
      await loadAvailability();
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteLeave = async (id) => {
    setError('');
    try {
      await api.delete(`/availability/leaves/${id}`);
      setLeaves((prev) => prev.filter((l) => l._id !== id));
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <div className="py-12 text-center text-slate-500">Loading schedule settings...</div>;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Availability & Leave Exceptions</h1>
        <p className="text-sm text-slate-500">
          Configure weekly consulting hours, lunch breaks, and days off
        </p>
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

      <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Weekly Consulting Hours</h2>
          <button
            onClick={saveSchedule}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Weekly Schedule'}
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {schedule.map((day) => (
            <div
              key={day.dayOfWeek}
              className="py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
            >
              <label className="flex items-center gap-3 w-40 cursor-pointer">
                <input
                  type="checkbox"
                  checked={day.isActive}
                  onChange={(e) => updateDay(day.dayOfWeek, 'isActive', e.target.checked)}
                  className="rounded text-teal-700 focus:ring-teal-600"
                />
                <span className={`text-sm font-semibold ${day.isActive ? 'text-slate-900' : 'text-slate-400'}`}>
                  {DAYS[day.dayOfWeek]}
                </span>
              </label>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500">Work:</span>
                  <input
                    type="time"
                    disabled={!day.isActive}
                    value={day.startTime}
                    onChange={(e) => updateDay(day.dayOfWeek, 'startTime', e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 disabled:bg-slate-100"
                  />
                  <span>to</span>
                  <input
                    type="time"
                    disabled={!day.isActive}
                    value={day.endTime}
                    onChange={(e) => updateDay(day.dayOfWeek, 'endTime', e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 disabled:bg-slate-100"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500">Break:</span>
                  <input
                    type="time"
                    disabled={!day.isActive}
                    value={day.breaks?.[0]?.startTime || '13:00'}
                    onChange={(e) => updateBreak(day.dayOfWeek, 'startTime', e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 disabled:bg-slate-100"
                  />
                  <span>to</span>
                  <input
                    type="time"
                    disabled={!day.isActive}
                    value={day.breaks?.[0]?.endTime || '14:00'}
                    onChange={(e) => updateBreak(day.dayOfWeek, 'endTime', e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 disabled:bg-slate-100"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2">
          <CalendarOff className="w-5 h-5 text-teal-700" />
          <h2 className="text-lg font-bold text-slate-900">Leave & Time-Off Exceptions</h2>
        </div>

        <form onSubmit={addLeave} className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
            <input
              type="date"
              required
              value={leaveDate}
              onChange={(e) => setLeaveDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
            >
              <option value="full-day">Full Day</option>
              <option value="partial">Partial Hours</option>
            </select>
          </div>
          {leaveType === 'partial' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">From</label>
                <input
                  type="time"
                  value={leaveStart}
                  onChange={(e) => setLeaveStart(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">To</label>
                <input
                  type="time"
                  value={leaveEnd}
                  onChange={(e) => setLeaveEnd(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
              </div>
            </>
          )}
          <div className={leaveType === 'full-day' ? 'sm:col-span-2' : ''}>
            <label className="block text-xs font-medium text-slate-700 mb-1">Reason</label>
            <input
              value={leaveReason}
              onChange={(e) => setLeaveReason(e.target.value)}
              placeholder="Medical conference, personal leave..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
          >
            <Plus className="w-4 h-4" />
            Add Leave
          </button>
        </form>

        {leaves.length === 0 ? (
          <p className="text-xs text-slate-500">No upcoming leaves configured.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {leaves.map((l) => (
              <div key={l._id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold text-slate-900">{l.date}</span>
                  <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 capitalize">
                    {l.type}
                    {l.type === 'partial' ? ` (${l.startTime}–${l.endTime})` : ''}
                  </span>
                  {l.reason && <span className="ml-2 text-slate-500">{l.reason}</span>}
                </div>
                <button
                  onClick={() => deleteLeave(l._id)}
                  className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

