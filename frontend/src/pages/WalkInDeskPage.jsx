import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { AlertCircle, CheckCircle2, UserPlus } from 'lucide-react';
import api from '../api/client';
import SlotPicker from '../components/SlotPicker';

export default function WalkInDeskPage() {
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [selectedDoctor, setSelectedDoctor] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [selectedSlot, setSelectedSlot] = useState(null);

  const [mode, setMode] = useState('existing'); // 'existing' | 'new'
  const [patientId, setPatientId] = useState('');
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [reason, setReason] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/doctors'), api.get('/reports/patients')]).then(([dRes, pRes]) => {
      const docs = dRes.data.doctors || [];
      const pats = pRes.data.patients || [];
      setDoctors(docs);
      setPatients(pats);
      if (docs[0]) setSelectedDoctor(docs[0]._id);
      if (pats[0]) setPatientId(pats[0]._id);
    });
  }, []);

  const handleWalkInSubmit = async (e) => {
    e.preventDefault();
    if (!selectedDoctor || !selectedSlot) {
      setError('Please select a doctor and an available slot');
      return;
    }
    setError('');
    setFeedback('');
    setSubmitting(true);

    try {
      const payload = {
        doctorId: selectedDoctor,
        date: format(selectedDate, 'yyyy-MM-dd'),
        startTime: selectedSlot.startTime,
        reason,
        tzOffsetMinutes: new Date().getTimezoneOffset(),
        ...(mode === 'existing'
          ? { patientId }
          : { patient: { name: newName, email: newEmail, phone: newPhone } }),
      };

      const { data } = await api.post('/appointments/walk-in', payload);
      setFeedback(
        `Walk-in booked & confirmed for ${data.appointment.patient?.name} on ${data.appointment.date} at ${data.appointment.startTime}.`
      );
      setSelectedSlot(null);
      setReason('');
      if (mode === 'new') {
        setNewName('');
        setNewEmail('');
        setNewPhone('');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Receptionist Walk-in Desk</h1>
        <p className="text-sm text-slate-500">
          Book confirmed appointments on behalf of walk-in or phone-in patients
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

      <form onSubmit={handleWalkInSubmit} className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-teal-700" />
              1. Patient & Doctor Details
            </h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMode('existing')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  mode === 'existing' ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Existing Patient
              </button>
              <button
                type="button"
                onClick={() => setMode('new')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  mode === 'new' ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                New Walk-in Patient
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {mode === 'existing' ? (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Select Patient</label>
                <select
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {patients.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} ({p.email})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Full Name *"
                  className="px-3 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
                <input
                  required
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="Email *"
                  className="px-3 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
                <input
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="Phone"
                  className="px-3 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Select Doctor</label>
              <select
                value={selectedDoctor}
                onChange={(e) => {
                  setSelectedDoctor(e.target.value);
                  setSelectedSlot(null);
                }}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {doctors.map((d) => (
                  <option key={d._id} value={d._id}>
                    Dr. {d.user?.name} — {d.department?.name} (${d.fee})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Visit Reason</label>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Walk-in consultation reason..."
              className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm"
            />
          </div>
        </div>

        {selectedDoctor && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-slate-900">2. Pick Date & Available Slot</h2>
            <SlotPicker
              doctorId={selectedDoctor}
              selectedDate={selectedDate}
              onDateChange={setSelectedDate}
              selectedSlot={selectedSlot}
              onSlotSelect={setSelectedSlot}
            />
            <div className="flex justify-end pt-3 border-t border-slate-200">
              <button
                type="submit"
                disabled={!selectedSlot || submitting}
                className="px-6 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 disabled:opacity-50"
              >
                {submitting ? 'Booking...' : 'Book Walk-in Appointment'}
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}

