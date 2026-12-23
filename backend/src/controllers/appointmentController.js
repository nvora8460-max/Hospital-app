const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const User = require('../models/User');
const Prescription = require('../models/Prescription');
const env = require('../config/env');
const { withOptionalTransaction } = require('../config/db');
const { generateSlotsForDoctorDate } = require('../services/slotService');
const { sendAndLogNotification } = require('../services/notificationService');
const { scheduleAppointmentReminders } = require('../services/reminderService');
const { emitSlotUpdate } = require('../services/socketService');
const { AppError } = require('../utils/errors');

async function bookSlotInternal({
  patientUser,
  doctorId,
  date,
  startTime,
  reason = '',
  tzOffsetMinutes = 0,
  isWalkIn = false,
  bookedByUserId,
  rescheduledFromId = null,
  session = null,
}) {
  const slotData = await generateSlotsForDoctorDate({
    doctorId,
    date,
    tzOffsetMinutes,
    includePast: false,
  });

  if (slotData.isOnLeave) {
    throw new AppError(slotData.leaveReason || 'Doctor is on leave for the selected date', 400);
  }

  const matched = slotData.slots.find((s) => s.startTime === startTime);
  if (!matched) {
    throw new AppError('Selected time slot does not exist in doctor schedule', 400);
  }
  if (matched.status === 'booked') {
    throw new AppError('This time slot has already been booked', 409);
  }
  if (matched.status === 'past') {
    throw new AppError('Cannot book a time slot in the past', 400);
  }

  const payload = {
    patient: patientUser._id,
    doctor: doctorId,
    date,
    startTime: matched.startTime,
    endTime: matched.endTime,
    scheduledAt: new Date(matched.scheduledAt),
    status: isWalkIn ? 'confirmed' : 'booked',
    reason,
    isWalkIn,
    bookedBy: bookedByUserId || patientUser._id,
    ...(rescheduledFromId ? { rescheduledFrom: rescheduledFromId } : {}),
  };

  let created;
  if (session) {
    const [doc] = await Appointment.create([payload], { session });
    created = doc;
  } else {
    created = await Appointment.create(payload);
  }

  return created;
}

async function hydrateAppointment(id) {
  return Appointment.findById(id)
    .populate('patient', 'name email phone dateOfBirth gender bloodGroup')
    .populate({
      path: 'doctor',
      populate: [
        { path: 'user', select: 'name email phone' },
        { path: 'department', select: 'name slug' },
      ],
    });
}

async function attachPrescriptions(appointments) {
  const ids = appointments.map((a) => a._id);
  const prescriptions = await Prescription.find({ appointment: { $in: ids } }).select('_id appointment diagnosis');
  const map = new Map(prescriptions.map((p) => [String(p.appointment), p]));
  return appointments.map((a) => {
    const obj = a.toObject();
    obj.prescription = map.get(String(a._id)) || null;
    return obj;
  });
}

async function createAppointment(req, res, next) {
  try {
    const { doctorId, date, startTime, reason, tzOffsetMinutes } = req.body;

    const appointment = await withOptionalTransaction(async (session) =>
      bookSlotInternal({
        patientUser: req.user,
        doctorId,
        date,
        startTime,
        reason,
        tzOffsetMinutes: Number(tzOffsetMinutes || 0),
        isWalkIn: false,
        bookedByUserId: req.user._id,
        session,
      })
    );

    const populated = await hydrateAppointment(appointment._id);
    emitSlotUpdate(doctorId, date);

    const doctorName = populated.doctor?.user?.name || 'Doctor';
    await sendAndLogNotification({
      user: req.user,
      appointmentId: populated._id,
      type: 'booking_confirmation',
      subject: `Appointment Confirmed: ${date} at ${startTime}`,
      message: `Hello ${req.user.name},\n\nYour appointment with Dr. ${doctorName} (${populated.doctor?.specialization}) is booked for ${date} at ${startTime}.\n\nThank you for choosing CarePulse Medical Center.`,
    });

    await scheduleAppointmentReminders(populated);

    res.status(201).json({ success: true, appointment: populated });
  } catch (err) {
    next(err);
  }
}

async function createWalkInAppointment(req, res, next) {
  try {
    const { patientId, patient: newPatient, doctorId, date, startTime, reason, tzOffsetMinutes } = req.body;

    let patientUser = null;
    if (patientId) {
      patientUser = await User.findById(patientId);
      if (!patientUser) {
        return next(new AppError('Patient not found', 404));
      }
    } else if (newPatient?.email) {
      patientUser = await User.findOne({ email: newPatient.email.toLowerCase() });
      if (!patientUser) {
        patientUser = await User.create({
          name: newPatient.name,
          email: newPatient.email,
          phone: newPatient.phone || '',
          password: `WalkIn@${Math.random().toString(36).slice(-8)}`,
          role: 'patient',
        });
      }
    } else {
      return next(new AppError('Provide patientId or patient details (name, email)', 400));
    }

    const appointment = await withOptionalTransaction(async (session) =>
      bookSlotInternal({
        patientUser,
        doctorId,
        date,
        startTime,
        reason,
        tzOffsetMinutes: Number(tzOffsetMinutes || 0),
        isWalkIn: true,
        bookedByUserId: req.user._id,
        session,
      })
    );

    const populated = await hydrateAppointment(appointment._id);
    emitSlotUpdate(doctorId, date);

    const doctorName = populated.doctor?.user?.name || 'Doctor';
    await sendAndLogNotification({
      user: patientUser,
      appointmentId: populated._id,
      type: 'booking_confirmation',
      subject: `Walk-in Appointment Confirmed: ${date} at ${startTime}`,
      message: `Hello ${patientUser.name},\n\nOur reception desk has booked your appointment with Dr. ${doctorName} on ${date} at ${startTime}.`,
    });

    res.status(201).json({ success: true, appointment: populated });
  } catch (err) {
    next(err);
  }
}

async function getMyAppointments(req, res, next) {
  try {
    const filter = { patient: req.user._id };
    if (req.query.status) {
      filter.status = req.query.status;
    }

    const appointments = await Appointment.find(filter)
      .populate({
        path: 'doctor',
        populate: [
          { path: 'user', select: 'name email phone' },
          { path: 'department', select: 'name slug' },
        ],
      })
      .sort({ scheduledAt: -1 });

    const enriched = await attachPrescriptions(appointments);
    res.json({ success: true, appointments: enriched });
  } catch (err) {
    next(err);
  }
}

async function getDoctorSchedule(req, res, next) {
  try {
    const doctor = await Doctor.findOne({ user: req.user._id });
    if (!doctor) {
      return next(new AppError('Doctor profile not found', 404));
    }

    const filter = { doctor: doctor._id };
    if (req.query.date) {
      filter.date = req.query.date;
    } else if (req.query.from || req.query.to) {
      filter.date = {};
      if (req.query.from) filter.date.$gte = req.query.from;
      if (req.query.to) filter.date.$lte = req.query.to;
    }
    if (req.query.status) {
      filter.status = req.query.status;
    }

    const appointments = await Appointment.find(filter)
      .populate('patient', 'name email phone dateOfBirth gender bloodGroup')
      .sort({ date: 1, startTime: 1 });

    const enriched = await attachPrescriptions(appointments);
    res.json({ success: true, appointments: enriched });
  } catch (err) {
    next(err);
  }
}

async function listAllAppointments(req, res, next) {
  try {
    const { date, status, doctorId } = req.query;
    const filter = {};
    if (date) filter.date = date;
    if (status) filter.status = status;
    if (doctorId) filter.doctor = doctorId;

    const appointments = await Appointment.find(filter)
      .populate('patient', 'name email phone')
      .populate({
        path: 'doctor',
        populate: [
          { path: 'user', select: 'name email' },
          { path: 'department', select: 'name' },
        ],
      })
      .sort({ scheduledAt: -1 })
      .limit(200);

    const enriched = await attachPrescriptions(appointments);
    res.json({ success: true, appointments: enriched });
  } catch (err) {
    next(err);
  }
}

async function cancelAppointment(req, res, next) {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return next(new AppError('Appointment not found', 404));
    }

    const isStaff = ['admin', 'receptionist'].includes(req.user.role);
    const isOwningPatient = String(appointment.patient) === String(req.user._id);
    let isOwningDoctor = false;
    if (req.user.role === 'doctor') {
      const doctor = await Doctor.findOne({ user: req.user._id });
      isOwningDoctor = doctor && String(appointment.doctor) === String(doctor._id);
    }

    if (!isStaff && !isOwningPatient && !isOwningDoctor) {
      return next(new AppError('Not authorized to cancel this appointment', 403));
    }

    if (['completed', 'cancelled', 'no-show'].includes(appointment.status)) {
      return next(new AppError(`Cannot cancel an appointment with status "${appointment.status}"`, 400));
    }

    if (isOwningPatient && !isStaff && !isOwningDoctor) {
      const hoursUntil = (new Date(appointment.scheduledAt).getTime() - Date.now()) / 3600000;
      if (hoursUntil < env.cancellationWindowHours) {
        return next(
          new AppError(
            `Cancellations must be made at least ${env.cancellationWindowHours} hours before the appointment`,
            400
          )
        );
      }
    }

    appointment.status = 'cancelled';
    appointment.cancelledBy = req.user._id;
    appointment.cancelledAt = new Date();
    appointment.cancellationReason = req.body.reason || 'Cancelled by user';
    await appointment.save();

    const populated = await hydrateAppointment(appointment._id);
    emitSlotUpdate(appointment.doctor, appointment.date);

    if (populated.patient) {
      await sendAndLogNotification({
        user: populated.patient,
        appointmentId: populated._id,
        type: 'cancellation',
        subject: `Appointment Cancelled: ${populated.date} at ${populated.startTime}`,
        message: `Hello ${populated.patient.name},\n\nYour appointment on ${populated.date} at ${populated.startTime} with Dr. ${populated.doctor?.user?.name || 'Doctor'} has been cancelled.`,
      });
    }

    res.json({ success: true, appointment: populated });
  } catch (err) {
    next(err);
  }
}

async function rescheduleAppointment(req, res, next) {
  try {
    const { date, startTime, reason, tzOffsetMinutes } = req.body;
    const oldAppointment = await Appointment.findById(req.params.id);

    if (!oldAppointment) {
      return next(new AppError('Appointment not found', 404));
    }

    const isStaff = ['admin', 'receptionist'].includes(req.user.role);
    const isOwningPatient = String(oldAppointment.patient) === String(req.user._id);
    if (!isStaff && !isOwningPatient) {
      return next(new AppError('Not authorized to reschedule this appointment', 403));
    }

    if (!['booked', 'confirmed'].includes(oldAppointment.status)) {
      return next(new AppError(`Cannot reschedule an appointment with status "${oldAppointment.status}"`, 400));
    }

    if (isOwningPatient && !isStaff) {
      const hoursUntil = (new Date(oldAppointment.scheduledAt).getTime() - Date.now()) / 3600000;
      if (hoursUntil < env.cancellationWindowHours) {
        return next(
          new AppError(
            `Rescheduling must be done at least ${env.cancellationWindowHours} hours before the appointment`,
            400
          )
        );
      }
    }

    const patientUser = await User.findById(oldAppointment.patient);

    const newAppointment = await withOptionalTransaction(async (session) => {
      // Cancel old slot first inside transaction or sequentially; if booking same slot, fails cleanly
      oldAppointment.status = 'cancelled';
      oldAppointment.cancelledBy = req.user._id;
      oldAppointment.cancelledAt = new Date();
      oldAppointment.cancellationReason = 'Rescheduled to a new slot';

      if (session) {
        await oldAppointment.save({ session });
      }

      const created = await bookSlotInternal({
        patientUser,
        doctorId: oldAppointment.doctor,
        date,
        startTime,
        reason: reason || oldAppointment.reason,
        tzOffsetMinutes: Number(tzOffsetMinutes || 0),
        isWalkIn: oldAppointment.isWalkIn,
        bookedByUserId: req.user._id,
        rescheduledFromId: oldAppointment._id,
        session,
      });

      if (!session) {
        await oldAppointment.save();
      }

      return created;
    });

    const populated = await hydrateAppointment(newAppointment._id);
    emitSlotUpdate(oldAppointment.doctor, oldAppointment.date);
    emitSlotUpdate(oldAppointment.doctor, date);

    if (patientUser) {
      await sendAndLogNotification({
        user: patientUser,
        appointmentId: populated._id,
        type: 'reschedule',
        subject: `Appointment Rescheduled: ${date} at ${startTime}`,
        message: `Hello ${patientUser.name},\n\nYour appointment with Dr. ${populated.doctor?.user?.name || 'Doctor'} has been rescheduled to ${date} at ${startTime}.`,
      });
    }

    await scheduleAppointmentReminders(populated);

    res.json({ success: true, appointment: populated });
  } catch (err) {
    next(err);
  }
}

async function updateAppointmentStatus(req, res, next) {
  try {
    const { status } = req.body;
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return next(new AppError('Appointment not found', 404));
    }

    if (req.user.role === 'doctor') {
      const doctor = await Doctor.findOne({ user: req.user._id });
      if (!doctor || String(appointment.doctor) !== String(doctor._id)) {
        return next(new AppError('Not authorized to update this appointment', 403));
      }
    }

    if (appointment.status === 'cancelled') {
      return next(new AppError('Cannot change status of a cancelled appointment', 400));
    }

    appointment.status = status;
    await appointment.save();

    const populated = await hydrateAppointment(appointment._id);
    res.json({ success: true, appointment: populated });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createAppointment,
  createWalkInAppointment,
  getMyAppointments,
  getDoctorSchedule,
  listAllAppointments,
  cancelAppointment,
  rescheduleAppointment,
  updateAppointmentStatus,
};

