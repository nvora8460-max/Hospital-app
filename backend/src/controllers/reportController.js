const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const Department = require('../models/Department');
const User = require('../models/User');
const Notification = require('../models/Notification');

async function getOverviewReport(req, res, next) {
  try {
    const days = Math.min(Number(req.query.days) || 14, 90);
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    const cutoffStr = cutoff.toISOString().slice(0, 10);

    const [
      totalAppointments,
      statusCounts,
      activeDoctors,
      totalPatients,
      totalDepartments,
      byDayRaw,
      byDoctorRaw,
      byDepartmentRaw,
    ] = await Promise.all([
      Appointment.countDocuments(),
      Appointment.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Doctor.countDocuments({ isActive: true }),
      User.countDocuments({ role: 'patient', isActive: true }),
      Department.countDocuments({ isActive: true }),
      Appointment.aggregate([
        { $match: { date: { $gte: cutoffStr } } },
        {
          $group: {
            _id: '$date',
            total: { $sum: 1 },
            completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
            cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
            noShow: { $sum: { $cond: [{ $eq: ['$status', 'no-show'] }, 1, 0] } },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Appointment.aggregate([
        {
          $group: {
            _id: '$doctor',
            total: { $sum: 1 },
            completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
            cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
            noShow: { $sum: { $cond: [{ $eq: ['$status', 'no-show'] }, 1, 0] } },
          },
        },
        {
          $lookup: {
            from: 'doctors',
            localField: '_id',
            foreignField: '_id',
            as: 'doctor',
          },
        },
        { $unwind: '$doctor' },
        {
          $lookup: {
            from: 'users',
            localField: 'doctor.user',
            foreignField: '_id',
            as: 'user',
          },
        },
        { $unwind: '$user' },
        {
          $project: {
            _id: 0,
            doctorId: '$_id',
            name: '$user.name',
            specialization: '$doctor.specialization',
            total: 1,
            completed: 1,
            cancelled: 1,
            noShow: 1,
          },
        },
        { $sort: { total: -1 } },
      ]),
      Appointment.aggregate([
        {
          $lookup: {
            from: 'doctors',
            localField: 'doctor',
            foreignField: '_id',
            as: 'doc',
          },
        },
        { $unwind: '$doc' },
        {
          $group: {
            _id: '$doc.department',
            total: { $sum: 1 },
            completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
            cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
          },
        },
        {
          $lookup: {
            from: 'departments',
            localField: '_id',
            foreignField: '_id',
            as: 'department',
          },
        },
        { $unwind: '$department' },
        {
          $project: {
            _id: 0,
            departmentId: '$_id',
            name: '$department.name',
            total: 1,
            completed: 1,
            cancelled: 1,
          },
        },
        { $sort: { total: -1 } },
      ]),
    ]);

    const statusMap = Object.fromEntries(statusCounts.map((s) => [s._id, s.count]));
    const cancelledCount = statusMap.cancelled || 0;
    const noShowCount = statusMap['no-show'] || 0;
    const completedCount = statusMap.completed || 0;
    const activeCount = (statusMap.booked || 0) + (statusMap.confirmed || 0);

    const cancellationRate = totalAppointments
      ? Number(((cancelledCount / totalAppointments) * 100).toFixed(1))
      : 0;
    const noShowRate = totalAppointments
      ? Number(((noShowCount / totalAppointments) * 100).toFixed(1))
      : 0;

    res.json({
      success: true,
      summary: {
        totalAppointments,
        activeCount,
        completedCount,
        cancelledCount,
        noShowCount,
        cancellationRate,
        noShowRate,
        activeDoctors,
        totalPatients,
        totalDepartments,
      },
      statusBreakdown: [
        { name: 'Booked', value: statusMap.booked || 0 },
        { name: 'Confirmed', value: statusMap.confirmed || 0 },
        { name: 'Completed', value: completedCount },
        { name: 'Cancelled', value: cancelledCount },
        { name: 'No-Show', value: noShowCount },
      ],
      appointmentsPerDay: byDayRaw.map((d) => ({
        date: d._id,
        total: d.total,
        completed: d.completed,
        cancelled: d.cancelled,
        noShow: d.noShow,
      })),
      appointmentsPerDoctor: byDoctorRaw,
      appointmentsPerDepartment: byDepartmentRaw,
    });
  } catch (err) {
    next(err);
  }
}

async function listPatients(req, res, next) {
  try {
    const { search } = req.query;
    const filter = { role: 'patient', isActive: true };
    if (search && search.trim()) {
      const re = new RegExp(search.trim(), 'i');
      filter.$or = [{ name: re }, { email: re }, { phone: re }];
    }

    const patients = await User.find(filter).sort({ createdAt: -1 }).limit(50);
    res.json({ success: true, patients });
  } catch (err) {
    next(err);
  }
}

async function getMyNotifications(req, res, next) {
  try {
    const notifications = await Notification.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(30);
    res.json({ success: true, notifications });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getOverviewReport,
  listPatients,
  getMyNotifications,
};

