import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Clock,
  FilePlus2,
  Plus,
  Trash2,
  User,
  X,
} from 'lucide-react';
import api from '../api/client';
import StatusBadge from '../components/StatusBadge';

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function DoctorSchedulePage() {
  const [dateFilter, setDateFilter] = useState('');
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Prescription modal state
  const [rxTarget, setRxTarget] = useState(null);
  const [diagnosis, setDiagnosis] = useState('');
  const [bp, setBp] = useState('');
  const [temp, setTemp] = useState('');
  const [pulse, setPulse] = useState('');
  const [weight, setWeight] = useState('');
  const [notes, setNotes] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [medicines, setMedicines] = useState([
    { name: '', dosage: '', frequency: '', duration: '', instructions: '' },
  ]);
  const [savingRx, setSavingRx] = useState(false);

  // Patient history modal
  const [historyData, setHistoryData] = useState(null);

  const loadSchedule = useCallback(async (dateVal = dateFilter) => {
    setLoading(true);
    try {
      const qs = dateVal ? `?date=${dateVal}` : '';
      const { data } = await api.get(`/appointments/doctor/schedule${qs}`);
      setAppointments(data.appointments || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [dateFilter]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  const updateStatus = async (id, status) => {
    setError('');
    setFeedback('');
    try {
      await api.patch(`/appointments/${id}/status`, { status });
      setFeedback(`Appointment marked as ${status}.`);
      await loadSchedule();
    } catch (err) {
      setError(err.message);
    }
  };

  const openRxModal = (appt) => {
    setRxTarget(appt);
    setDiagnosis('');
    setBp('');
    setTemp('');
    setPulse('');
    setWeight('');
    setNotes('');
    setFollowUpDate('');
    setMedicines([{ name: '', dosage: '', frequency: '', duration: '', instructions: '' }]);
  };

  const addMedicineRow = () => {
    setMedicines((prev) => [
      ...prev,
      { name: '', dosage: '', frequency: '', duration: '', instructions: '' },
    ]);
  };

  const updateMed = (idx, field, val) => {
    setMedicines((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: val } : m)));
  };

  const removeMed = (idx) => {
    setMedicines((prev) => prev.filter((_, i) => i !== idx));
  };

  const submitPrescription = async (e) => {
    e.preventDefault();
    if (!rxTarget) return;
    setError('');
    setSavingRx(true);
    try {
      await api.post('/prescriptions', {
        appointmentId: rxTarget._id,
        diagnosis,
        vitals: { bloodPressure: bp, temperature: temp, pulse, weight },
        medicines,
        notes,
        followUpDate,
      });
      setRxTarget(null);
      setFeedback('Prescription saved and visit marked completed.');
      await loadSchedule();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingRx(false);
    }
  };

  const viewPatientHistory = async (patientId, patientName) => {
    try {
      const { data } = await api.get(`/prescriptions/patient/${patientId}`);
      setHistoryData({ patientName, ...data });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Doctor Schedule</h1>
          <p className="text-sm text-slate-500">
            Manage daily consultations, update visit statuses, and write prescriptions
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
          />
          <button
            onClick={() => setDateFilter(todayStr())}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white hover:bg-slate-50"
          >
            Today
          </button>
          {dateFilter && (
            <button
              onClick={() => setDateFilter('')}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-teal-700 hover:bg-teal-50"
            >
              Show All
            </button>
          )}
        </div>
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

      {loading ? (
        <div className="py-12 text-center text-slate-500">Loading schedule...</div>
      ) : appointments.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
          No appointments found for this view.
        </div>
      ) : (
        <div className="space-y-4">
          {appointments.map((appt) => (
            <div
              key={appt._id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                    <User className="w-4 h-4 text-teal-700" />
                    {appt.patient?.name}
                  </span>
                  <StatusBadge status={appt.status} />
                  {appt.isWalkIn && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-medium">
                      Walk-in
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-4 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    {appt.date} • {appt.startTime} – {appt.endTime}
                  </span>
                  <span>{appt.patient?.email}</span>
                  {appt.patient?.phone && <span>{appt.patient.phone}</span>}
                </div>

                {appt.reason && (
                  <p className="text-xs text-slate-500">Reason: {appt.reason}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {appt.patient?._id && (
                  <button
                    onClick={() => viewPatientHistory(appt.patient._id, appt.patient.name)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <ClipboardList className="w-3.5 h-3.5" />
                    History
                  </button>
                )}

                {appt.status === 'booked' && (
                  <button
                    onClick={() => updateStatus(appt._id, 'confirmed')}
                    className="px-3 py-2 rounded-lg bg-sky-50 text-sky-800 border border-sky-200 text-xs font-semibold hover:bg-sky-100"
                  >
                    Confirm
                  </button>
                )}

                {['booked', 'confirmed'].includes(appt.status) && (
                  <>
                    <button
                      onClick={() => updateStatus(appt._id, 'completed')}
                      className="px-3 py-2 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold hover:bg-emerald-100"
                    >
                      Mark Complete
                    </button>
                    <button
                      onClick={() => updateStatus(appt._id, 'no-show')}
                      className="px-3 py-2 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold hover:bg-amber-100"
                    >
                      No-Show
                    </button>
                  </>
                )}

                {['booked', 'confirmed', 'completed'].includes(appt.status) && !appt.prescription && (
                  <button
                    onClick={() => openRxModal(appt)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" />
                    Write Prescription
                  </button>
                )}

                {appt.prescription && (
                  <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
                    Rx Issued
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {rxTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Write Digital Prescription</h3>
                <p className="text-xs text-slate-500">
                  Patient: {rxTarget.patient?.name} • {rxTarget.date} at {rxTarget.startTime}
                </p>
              </div>
              <button onClick={() => setRxTarget(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={submitPrescription} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Diagnosis *</label>
                <input
                  required
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  placeholder="e.g. Acute viral pharyngitis"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <input
                  value={bp}
                  onChange={(e) => setBp(e.target.value)}
                  placeholder="BP (120/80)"
                  className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
                <input
                  value={temp}
                  onChange={(e) => setTemp(e.target.value)}
                  placeholder="Temp (98.6 F)"
                  className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
                <input
                  value={pulse}
                  onChange={(e) => setPulse(e.target.value)}
                  placeholder="Pulse (72 bpm)"
                  className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
                <input
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  placeholder="Weight (70 kg)"
                  className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold text-slate-800">Medicines *</label>
                  <button
                    type="button"
                    onClick={addMedicineRow}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Medicine
                  </button>
                </div>

                {medicines.map((med, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <input
                        required
                        value={med.name}
                        onChange={(e) => updateMed(idx, 'name', e.target.value)}
                        placeholder="Medicine name"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                      <input
                        required
                        value={med.dosage}
                        onChange={(e) => updateMed(idx, 'dosage', e.target.value)}
                        placeholder="Dosage (500 mg)"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                      <input
                        required
                        value={med.frequency}
                        onChange={(e) => updateMed(idx, 'frequency', e.target.value)}
                        placeholder="Freq (Twice daily)"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                      <div className="flex gap-1.5">
                        <input
                          required
                          value={med.duration}
                          onChange={(e) => updateMed(idx, 'duration', e.target.value)}
                          placeholder="Duration (5 days)"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                        />
                        {medicines.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeMed(idx)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      value={med.instructions}
                      onChange={(e) => updateMed(idx, 'instructions', e.target.value)}
                      placeholder="Instructions (e.g. Take after meals)"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Clinical Notes</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Rest, hydration, lab follow-up..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Follow-up Date</label>
                  <input
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setRxTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingRx}
                  className="px-5 py-2 rounded-lg bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 disabled:opacity-50"
                >
                  {savingRx ? 'Saving...' : 'Issue Prescription'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {historyData && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                Medical History — {historyData.patientName}
              </h3>
              <button onClick={() => setHistoryData(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            {historyData.prescriptions?.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">No previous prescriptions on record.</p>
            ) : (
              <div className="space-y-3">
                {historyData.prescriptions.map((rx) => (
                  <div key={rx._id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5 text-xs">
                    <div className="flex justify-between font-semibold text-slate-800">
                      <span>{rx.diagnosis}</span>
                      <span className="text-slate-500">{rx.appointment?.date}</span>
                    </div>
                    <p className="text-slate-600">
                      By Dr. {rx.doctor?.user?.name} ({rx.doctor?.department?.name})
                    </p>
                    <p className="text-slate-700">
                      Meds: {rx.medicines.map((m) => `${m.name} ${m.dosage}`).join(', ')}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
