const Doctor = require('../models/Doctor');
const User = require('../models/User');
const Department = require('../models/Department');
const Availability = require('../models/Availability');
const { generateSlotsForDoctorDate } = require('../services/slotService');
const { AppError } = require('../utils/errors');

async function listDoctors(req, res, next) {
  try {
    const { search, department, specialization, includeInactive } = req.query;
    const filter = {};

    if (includeInactive !== 'true') {
      filter.isActive = true;
    }
    if (department) {
      filter.department = department;
    }
    if (specialization) {
      filter.specialization = new RegExp(specialization.trim(), 'i');
    }

    let doctors = await Doctor.find(filter)
      .populate('user', 'name email phone isActive')
      .populate('department', 'name slug icon')
      .sort({ createdAt: -1 });

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      doctors = doctors.filter((doc) => {
        const name = doc.user?.name?.toLowerCase() || '';
        const spec = doc.specialization?.toLowerCase() || '';
        const dept = doc.department?.name?.toLowerCase() || '';
        return name.includes(q) || spec.includes(q) || dept.includes(q);
      });
    }

    res.json({ success: true, doctors });
  } catch (err) {
    next(err);
  }
}

async function getDoctorById(req, res, next) {
  try {
    const doctor = await Doctor.findById(req.params.id)
      .populate('user', 'name email phone')
      .populate('department', 'name slug description icon');

    if (!doctor) {
      return next(new AppError('Doctor not found', 404));
    }

    const availability = await Availability.find({
      doctor: doctor._id,
      isActive: true,
    }).sort({ dayOfWeek: 1 });

    res.json({ success: true, doctor, availability });
  } catch (err) {
    next(err);
  }
}

async function getDoctorSlots(req, res, next) {
  try {
    const { date, tzOffsetMinutes, includePast } = req.query;
    if (!date) {
      return next(new AppError('Query parameter "date" (YYYY-MM-DD) is required', 400));
    }

    const result = await generateSlotsForDoctorDate({
      doctorId: req.params.id,
      date,
      tzOffsetMinutes: Number(tzOffsetMinutes || 0),
      includePast: includePast === 'true',
    });

    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

async function createDoctor(req, res, next) {
  try {
    const {
      name,
      email,
      password,
      phone,
      department,
      specialization,
      qualification,
      experience,
      fee,
      slotDuration,
      roomNumber,
      bio,
    } = req.body;

    const deptExists = await Department.findById(department);
    if (!deptExists) {
      return next(new AppError('Department not found', 404));
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return next(new AppError('A user with this email already exists', 409));
    }

    const user = await User.create({
      name,
      email,
      password: password || 'Doctor@123',
      role: 'doctor',
      phone: phone || '',
    });

    const doctor = await Doctor.create({
      user: user._id,
      department,
      specialization,
      qualification,
      experience,
      fee,
      slotDuration: slotDuration || 30,
      roomNumber,
      bio,
    });

    // Default Mon-Fri 09:00-17:00 schedule so newly added doctors are immediately bookable
    const defaultDays = [1, 2, 3, 4, 5].map((dayOfWeek) => ({
      doctor: doctor._id,
      dayOfWeek,
      startTime: '09:00',
      endTime: '17:00',
      breaks: [{ startTime: '13:00', endTime: '14:00' }],
      isActive: true,
    }));
    await Availability.insertMany(defaultDays);

    const populated = await Doctor.findById(doctor._id)
      .populate('user', 'name email phone')
      .populate('department', 'name slug icon');

    res.status(201).json({ success: true, doctor: populated });
  } catch (err) {
    next(err);
  }
}

async function updateDoctor(req, res, next) {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) {
      return next(new AppError('Doctor not found', 404));
    }

    const isAdminOrReceptionist = ['admin', 'receptionist'].includes(req.user.role);
    const isSelf = req.user.role === 'doctor' && String(doctor.user) === String(req.user._id);

    if (!isAdminOrReceptionist && !isSelf) {
      return next(new AppError('You do not have permission to update this doctor profile', 403));
    }

    const doctorFields = [
      'department',
      'specialization',
      'qualification',
      'experience',
      'fee',
      'slotDuration',
      'roomNumber',
      'bio',
      ...(isAdminOrReceptionist ? ['isActive'] : []),
    ];

    for (const field of doctorFields) {
      if (req.body[field] !== undefined) {
        doctor[field] = req.body[field];
      }
    }
    await doctor.save();

    if (req.body.name || req.body.phone) {
      await User.findByIdAndUpdate(doctor.user, {
        ...(req.body.name ? { name: req.body.name } : {}),
        ...(req.body.phone !== undefined ? { phone: req.body.phone } : {}),
      });
    }

    const populated = await Doctor.findById(doctor._id)
      .populate('user', 'name email phone')
      .populate('department', 'name slug icon');

    res.json({ success: true, doctor: populated });
  } catch (err) {
    next(err);
  }
}

async function deleteDoctor(req, res, next) {
  try {
    const doctor = await Doctor.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );

    if (!doctor) {
      return next(new AppError('Doctor not found', 404));
    }

    res.json({ success: true, doctor });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listDoctors,
  getDoctorById,
  getDoctorSlots,
  createDoctor,
  updateDoctor,
  deleteDoctor,
};

