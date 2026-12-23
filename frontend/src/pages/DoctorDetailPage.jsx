import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import { AlertCircle, ArrowLeft, Award, Building2, CheckCircle2, MapPin } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import SlotPicker from '../components/SlotPicker';

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function DoctorDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [doctor, setDoctor] = useState(null);
  const [availability, setAvailability] = useState([]);
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d;
  });
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/doctors/${id}`)
      .then((res) => {
        setDoctor(res.data.doctor);
        setAvailability(res.data.availability || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  const handleBook = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    if (!selectedSlot) {
      setError('Please select a time slot first');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await api.post('/appointments', {
        doctorId: id,
        date: format(selectedDate, 'yyyy-MM-dd'),
        startTime: selectedSlot.startTime,
        reason,
        tzOffsetMinutes: new Date().getTimezoneOffset(),
      });
      navigate('/my-appointments', {
        state: { bookedSuccess: `Confirmed for ${format(selectedDate, 'yyyy-MM-dd')} at ${selectedSlot.startTime}` },
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="py-12 text-center text-slate-500">Loading doctor profile...</div>;
  }

  if (!doctor) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
        <p className="text-rose-600 font-medium">{error || 'Doctor not found'}</p>
        <Link to="/" className="mt-4 inline-block text-sm text-teal-700 hover:underline">
          Back to doctors
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-teal-700">
        <ArrowLeft className="w-4 h-4" />
        Back to all doctors
      </Link>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-200">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-2xl bg-teal-700 text-white flex items-center justify-center text-2xl font-bold shrink-0">
              {doctor.user?.name?.charAt(0) || 'D'}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Dr. {doctor.user?.name}</h1>
              <p className="text-sm font-semibold text-teal-700">
                {doctor.specialization} • {doctor.qualification}
              </p>
              <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-slate-400" />
                  {doctor.department?.name}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Award className="w-3.5 h-3.5 text-slate-400" />
                  {doctor.experience} years experience
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  Room {doctor.roomNumber || 'Main OPD'}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-teal-50 border border-teal-200 rounded-xl px-5 py-3 text-right">
            <p className="text-xs text-teal-700 font-medium">Consultation Fee</p>
            <p className="text-2xl font-bold text-teal-900">${doctor.fee}</p>
          </div>
        </div>

        {doctor.bio && <p className="mt-4 text-sm text-slate-600">{doctor.bio}</p>}

        {availability.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2">
            {availability.map((a) => (
              <span
                key={a._id}
                className="text-xs bg-slate-100 text-slate-700 px-3 py-1 rounded-full font-medium"
              >
                {DAY_NAMES[a.dayOfWeek]}: {a.startTime}–{a.endTime}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <h2 className="text-lg font-bold text-slate-900">Select Date & Time Slot</h2>

        <SlotPicker
          doctorId={id}
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
          selectedSlot={selectedSlot}
          onSlotSelect={setSelectedSlot}
        />

        {error && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        <form onSubmit={handleBook} className="pt-4 border-t border-slate-200 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Reason for Visit / Symptoms (optional)
            </label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Briefly describe your symptoms or purpose of consultation..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-sm text-slate-600">
              {selectedSlot ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-teal-800">
                  <CheckCircle2 className="w-4 h-4 text-teal-600" />
                  Selected: {format(selectedDate, 'MMM d, yyyy')} at {selectedSlot.startTime}
                </span>
              ) : (
                'Choose an available slot above to continue'
              )}
            </div>

            {user?.role === 'patient' ? (
              <button
                type="submit"
                disabled={!selectedSlot || submitting}
                className="px-6 py-2.5 rounded-xl bg-teal-700 text-white font-semibold text-sm hover:bg-teal-800 disabled:opacity-50 transition-colors"
              >
                {submitting ? 'Booking...' : 'Confirm Appointment'}
              </button>
            ) : !user ? (
              <Link
                to="/login"
                className="px-6 py-2.5 rounded-xl bg-teal-700 text-white font-semibold text-sm hover:bg-teal-800 text-center"
              >
                Sign in as Patient to Book
              </Link>
            ) : (
              <span className="text-xs text-slate-500">
                Staff can book walk-ins from the Walk-in Desk.
              </span>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

