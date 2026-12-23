import { useCallback, useEffect, useState } from 'react';
import { DayPicker } from 'react-day-picker';
import { format } from 'date-fns';
import { io } from 'socket.io-client';
import { Clock, RefreshCw } from 'lucide-react';
import api from '../api/client';
import 'react-day-picker/style.css';

export default function SlotPicker({
  doctorId,
  selectedDate,
  onDateChange,
  selectedSlot,
  onSlotSelect,
}) {
  const [slotsInfo, setSlotsInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [liveRefreshNotice, setLiveRefreshNotice] = useState(false);

  const dateStr = selectedDate ? format(selectedDate, 'yyyy-MM-dd') : '';

  const fetchSlots = useCallback(async () => {
    if (!doctorId || !dateStr) return;
    setLoading(true);
    try {
      const tzOffsetMinutes = new Date().getTimezoneOffset();
      const { data } = await api.get(
        `/doctors/${doctorId}/slots?date=${dateStr}&tzOffsetMinutes=${tzOffsetMinutes}`
      );
      setSlotsInfo(data);
    } catch (err) {
      console.error(err);
      setSlotsInfo(null);
    } finally {
      setLoading(false);
    }
  }, [doctorId, dateStr]);

  useEffect(() => {
    fetchSlots();
  }, [fetchSlots]);

  useEffect(() => {
    if (!doctorId || !dateStr) return;
    const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;
    const socket = io(socketUrl, { transports: ['websocket', 'polling'] });

    socket.emit('doctor:subscribe', { doctorId, date: dateStr });
    socket.on('slots:updated', (payload) => {
      if (payload.doctorId === String(doctorId) && payload.date === dateStr) {
        setLiveRefreshNotice(true);
        fetchSlots();
        setTimeout(() => setLiveRefreshNotice(false), 3000);
      }
    });

    return () => {
      socket.emit('doctor:unsubscribe', { doctorId, date: dateStr });
      socket.disconnect();
    };
  }, [doctorId, dateStr, fetchSlots]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-4 flex justify-center">
        <DayPicker
          mode="single"
          selected={selectedDate}
          onSelect={(d) => {
            if (d) {
              onDateChange(d);
              onSlotSelect(null);
            }
          }}
          disabled={{ before: today }}
        />
      </div>

      <div className="lg:col-span-7 flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Available Time Slots {dateStr ? `for ${dateStr}` : ''}
            </h3>
            <p className="text-xs text-slate-500">
              {slotsInfo?.slotDuration ? `${slotsInfo.slotDuration}-minute consultations` : 'Select a date'}
            </p>
          </div>
          {liveRefreshNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 bg-teal-50 px-2.5 py-1 rounded-full">
              <RefreshCw className="w-3 h-3 animate-spin" />
              Live updated
            </span>
          )}
        </div>

        {loading ? (
          <div className="flex-1 flex items-center justify-center py-10 text-sm text-slate-500">
            Loading schedule...
          </div>
        ) : slotsInfo?.isOnLeave ? (
          <div className="flex-1 rounded-xl border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-800">
            {slotsInfo.leaveReason || 'Doctor is on leave for this date.'}
          </div>
        ) : !slotsInfo || slotsInfo.slots.length === 0 ? (
          <div className="flex-1 rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
            No consulting hours configured for this day. Please choose another date.
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
            {slotsInfo.slots.map((slot) => {
              const isSelected = selectedSlot?.startTime === slot.startTime;
              const isAvailable = slot.status === 'available';

              return (
                <button
                  key={slot.startTime}
                  type="button"
                  disabled={!isAvailable}
                  onClick={() => onSlotSelect(slot)}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg text-sm font-medium border transition-all ${
                    !isAvailable
                      ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed line-through'
                      : isSelected
                      ? 'bg-teal-700 text-white border-teal-700 shadow-sm ring-2 ring-teal-200'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-teal-600 hover:text-teal-700'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  {slot.startTime}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
