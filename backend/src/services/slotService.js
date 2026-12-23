const Doctor = require('../models/Doctor');
const Availability = require('../models/Availability');
const LeaveException = require('../models/LeaveException');
const Appointment = require('../models/Appointment');
const { AppError } = require('../utils/errors');
const {
  isValidDateStr,
  getDayOfWeek,
  parseTimeToMinutes,
  minutesToTime,
  buildScheduledAt,
  intervalsOverlap,
} = require('../utils/time');

async function generateSlotsForDoctorDate({
  doctorId,
  date,
  tzOffsetMinutes = 0,
  includePast = false,
  excludeAppointmentId = null,
}) {
  if (!isValidDateStr(date)) {
    throw new AppError('Invalid date format. Expected YYYY-MM-DD', 400);
  }

  const doctor = await Doctor.findById(doctorId);
  if (!doctor || !doctor.isActive) {
    throw new AppError('Doctor not found or inactive', 404);
  }

  const dayOfWeek = getDayOfWeek(date);

  const [availability, leaves, bookedAppointments] = await Promise.all([
    Availability.findOne({ doctor: doctorId, dayOfWeek, isActive: true }),
    LeaveException.find({ doctor: doctorId, date }),
    Appointment.find({
      doctor: doctorId,
      date,
      status: { $in: ['booked', 'confirmed', 'completed'] },
      ...(excludeAppointmentId ? { _id: { $ne: excludeAppointmentId } } : {}),
    }).select('startTime endTime'),
  ]);

  const fullDayLeave = leaves.find((l) => l.type === 'full-day');
  if (fullDayLeave) {
    return {
      date,
      dayOfWeek,
      slotDuration: doctor.slotDuration,
      isOnLeave: true,
      leaveReason: fullDayLeave.reason || 'Doctor is on leave',
      slots: [],
      availableSlots: [],
    };
  }

  if (!availability) {
    return {
      date,
      dayOfWeek,
      slotDuration: doctor.slotDuration,
      isOnLeave: false,
      slots: [],
      availableSlots: [],
    };
  }

  const workStart = parseTimeToMinutes(availability.startTime);
  const workEnd = parseTimeToMinutes(availability.endTime);
  const duration = doctor.slotDuration;

  const breakIntervals = (availability.breaks || []).map((b) => ({
    start: parseTimeToMinutes(b.startTime),
    end: parseTimeToMinutes(b.endTime),
  }));

  const partialLeaveIntervals = leaves
    .filter((l) => l.type === 'partial' && l.startTime && l.endTime)
    .map((l) => ({
      start: parseTimeToMinutes(l.startTime),
      end: parseTimeToMinutes(l.endTime),
    }));

  const bookedStarts = new Set(bookedAppointments.map((a) => a.startTime));
  const now = new Date();
  const slots = [];

  for (let cursor = workStart; cursor + duration <= workEnd; cursor += duration) {
    const slotEnd = cursor + duration;
    const inBreak = breakIntervals.some((b) => intervalsOverlap(cursor, slotEnd, b.start, b.end));
    if (inBreak) continue;

    const inLeave = partialLeaveIntervals.some((l) => intervalsOverlap(cursor, slotEnd, l.start, l.end));
    if (inLeave) continue;

    const startTime = minutesToTime(cursor);
    const endTime = minutesToTime(slotEnd);
    const scheduledAt = buildScheduledAt(date, startTime, tzOffsetMinutes);

    let status = 'available';
    if (bookedStarts.has(startTime)) {
      status = 'booked';
    } else if (!includePast && scheduledAt <= now) {
      status = 'past';
    }

    slots.push({
      startTime,
      endTime,
      scheduledAt: scheduledAt.toISOString(),
      status,
    });
  }

  return {
    date,
    dayOfWeek,
    slotDuration: duration,
    isOnLeave: false,
    slots,
    availableSlots: slots.filter((s) => s.status === 'available'),
  };
}

module.exports = { generateSlotsForDoctorDate };

