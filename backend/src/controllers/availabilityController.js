const Doctor = require('../models/Doctor');
const Availability = require('../models/Availability');
const LeaveException = require('../models/LeaveException');
const { AppError } = require('../utils/errors');
const { parseTimeToMinutes, isValidDateStr, isValidTimeStr } = require('../utils/time');

async function resolveDoctorId(req) {
  if (req.params.doctorId) {
    return req.params.doctorId;
  }
  const doctor = await Doctor.findOne({ user: req.user._id });
  if (!doctor) {
    throw new AppError('Doctor profile not found for current user', 404);
  }
  return doctor._id;
}

async function getDoctorAvailability(req, res, next) {
  try {
    const doctorId = await resolveDoctorId(req);
    const [schedule, leaves] = await Promise.all([
      Availability.find({ doctor: doctorId }).sort({ dayOfWeek: 1 }),
      LeaveException.find({ doctor: doctorId }).sort({ date: 1 }),
    ]);

    res.json({ success: true, schedule, leaves });
  } catch (err) {
    next(err);
  }
}

async function upsertDoctorAvailability(req, res, next) {
  try {
    const doctorId = await resolveDoctorId(req);
    const { schedule } = req.body;

    for (const day of schedule) {
      if (!isValidTimeStr(day.startTime) || !isValidTimeStr(day.endTime)) {
        return next(new AppError('Invalid startTime or endTime format (expected HH:mm)', 400));
      }
      if (parseTimeToMinutes(day.startTime) >= parseTimeToMinutes(day.endTime)) {
        return next(new AppError(`Day ${day.dayOfWeek}: endTime must be after startTime`, 400));
      }

      for (const b of day.breaks || []) {
        if (!isValidTimeStr(b.startTime) || !isValidTimeStr(b.endTime)) {
          return next(new AppError('Invalid break time format (expected HH:mm)', 400));
        }
        if (parseTimeToMinutes(b.startTime) >= parseTimeToMinutes(b.endTime)) {
          return next(new AppError('Break endTime must be after startTime', 400));
        }
      }
    }

    const ops = schedule.map((day) => ({
      updateOne: {
        filter: { doctor: doctorId, dayOfWeek: day.dayOfWeek },
        update: {
          $set: {
            doctor: doctorId,
            dayOfWeek: day.dayOfWeek,
            startTime: day.startTime,
            endTime: day.endTime,
            breaks: day.breaks || [],
            isActive: day.isActive !== undefined ? day.isActive : true,
          },
        },
        upsert: true,
      },
    }));

    if (ops.length > 0) {
      await Availability.bulkWrite(ops);
    }

    const updated = await Availability.find({ doctor: doctorId }).sort({ dayOfWeek: 1 });
    res.json({ success: true, schedule: updated });
  } catch (err) {
    next(err);
  }
}

async function addLeaveException(req, res, next) {
  try {
    const doctorId =
      req.body.doctorId && ['admin', 'receptionist'].includes(req.user.role)
        ? req.body.doctorId
        : await resolveDoctorId(req);

    const { date, type, startTime, endTime, reason } = req.body;

    if (!isValidDateStr(date)) {
      return next(new AppError('Invalid date format. Expected YYYY-MM-DD', 400));
    }

    if (type === 'partial') {
      if (!isValidTimeStr(startTime || '') || !isValidTimeStr(endTime || '')) {
        return next(new AppError('Partial leave requires valid startTime and endTime (HH:mm)', 400));
      }
      if (parseTimeToMinutes(startTime) >= parseTimeToMinutes(endTime)) {
        return next(new AppError('Partial leave endTime must be after startTime', 400));
      }
    }

    const leave = await LeaveException.create({
      doctor: doctorId,
      date,
      type: type || 'full-day',
      startTime: type === 'partial' ? startTime : '',
      endTime: type === 'partial' ? endTime : '',
      reason: reason || '',
    });

    res.status(201).json({ success: true, leave });
  } catch (err) {
    next(err);
  }
}

async function deleteLeaveException(req, res, next) {
  try {
    const leave = await LeaveException.findById(req.params.leaveId);
    if (!leave) {
      return next(new AppError('Leave entry not found', 404));
    }

    if (!['admin', 'receptionist'].includes(req.user.role)) {
      const doctor = await Doctor.findOne({ user: req.user._id });
      if (!doctor || String(leave.doctor) !== String(doctor._id)) {
        return next(new AppError('Not authorized to remove this leave entry', 403));
      }
    }

    await leave.deleteOne();
    res.json({ success: true, message: 'Leave entry removed' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDoctorAvailability,
  upsertDoctorAvailability,
  addLeaveException,
  deleteLeaveException,
};

