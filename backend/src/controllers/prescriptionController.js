const Prescription = require('../models/Prescription');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const { sendAndLogNotification } = require('../services/notificationService');
const { buildPrescriptionPdfStream } = require('../services/pdfService');
const { AppError } = require('../utils/errors');

async function createPrescription(req, res, next) {
  try {
    const { appointmentId, diagnosis, vitals, medicines, notes, followUpDate } = req.body;

    const appointment = await Appointment.findById(appointmentId).populate('patient', 'name email phone');
    if (!appointment) {
      return next(new AppError('Appointment not found', 404));
    }

    if (['cancelled', 'no-show'].includes(appointment.status)) {
      return next(new AppError('Cannot write a prescription for a cancelled or no-show appointment', 400));
    }

    const doctor = await Doctor.findOne({ user: req.user._id }).populate('user', 'name');
    if (!doctor || String(appointment.doctor) !== String(doctor._id)) {
      return next(new AppError('Only the assigned doctor can prescribe for this appointment', 403));
    }

    const existing = await Prescription.findOne({ appointment: appointment._id });
    if (existing) {
      return next(new AppError('A prescription already exists for this appointment', 409));
    }

    const prescription = await Prescription.create({
      appointment: appointment._id,
      patient: appointment.patient._id,
      doctor: doctor._id,
      diagnosis,
      vitals: vitals || {},
      medicines,
      notes: notes || '',
      followUpDate: followUpDate || '',
    });

    if (appointment.status !== 'completed') {
      appointment.status = 'completed';
      await appointment.save();
    }

    const populated = await Prescription.findById(prescription._id)
      .populate('patient', 'name email phone dateOfBirth gender bloodGroup')
      .populate({
        path: 'doctor',
        populate: [
          { path: 'user', select: 'name email' },
          { path: 'department', select: 'name' },
        ],
      })
      .populate('appointment', 'date startTime endTime reason');

    if (appointment.patient) {
      await sendAndLogNotification({
        user: appointment.patient,
        appointmentId: appointment._id,
        type: 'prescription_ready',
        subject: `Your Prescription is Ready (${appointment.date})`,
        message: `Hello ${appointment.patient.name},\n\nDr. ${doctor.user?.name || 'Doctor'} has issued your digital prescription for your visit on ${appointment.date}. You can view and download the PDF in your CarePulse patient portal.`,
      });
    }

    res.status(201).json({ success: true, prescription: populated });
  } catch (err) {
    next(err);
  }
}

async function getMyPrescriptions(req, res, next) {
  try {
    const prescriptions = await Prescription.find({ patient: req.user._id })
      .populate({
        path: 'doctor',
        populate: [
          { path: 'user', select: 'name email' },
          { path: 'department', select: 'name' },
        ],
      })
      .populate('appointment', 'date startTime endTime reason status')
      .sort({ createdAt: -1 });

    res.json({ success: true, prescriptions });
  } catch (err) {
    next(err);
  }
}

async function getPatientMedicalHistory(req, res, next) {
  try {
    const { patientId } = req.params;

    const [prescriptions, appointments] = await Promise.all([
      Prescription.find({ patient: patientId })
        .populate({
          path: 'doctor',
          populate: [
            { path: 'user', select: 'name' },
            { path: 'department', select: 'name' },
          ],
        })
        .populate('appointment', 'date startTime endTime reason')
        .sort({ createdAt: -1 }),
      Appointment.find({ patient: patientId })
        .populate({
          path: 'doctor',
          populate: [
            { path: 'user', select: 'name' },
            { path: 'department', select: 'name' },
          ],
        })
        .sort({ scheduledAt: -1 })
        .limit(50),
    ]);

    res.json({ success: true, prescriptions, appointments });
  } catch (err) {
    next(err);
  }
}

async function loadAndAuthorizePrescription(req) {
  const prescription = await Prescription.findById(req.params.id)
    .populate('patient', 'name email phone dateOfBirth gender bloodGroup')
    .populate({
      path: 'doctor',
      populate: [
        { path: 'user', select: 'name email' },
        { path: 'department', select: 'name' },
      ],
    })
    .populate('appointment', 'date startTime endTime reason');

  if (!prescription) {
    throw new AppError('Prescription not found', 404);
  }

  const isStaff = ['admin', 'receptionist'].includes(req.user.role);
  const isOwningPatient = String(prescription.patient?._id) === String(req.user._id);
  const isPrescribingDoctor =
    req.user.role === 'doctor' &&
    String(prescription.doctor?.user?._id) === String(req.user._id);

  if (!isStaff && !isOwningPatient && !isPrescribingDoctor) {
    throw new AppError('You do not have permission to access this prescription', 403);
  }

  return prescription;
}

async function getPrescriptionById(req, res, next) {
  try {
    const prescription = await loadAndAuthorizePrescription(req);
    res.json({ success: true, prescription });
  } catch (err) {
    next(err);
  }
}

async function downloadPrescriptionPdf(req, res, next) {
  try {
    const prescription = await loadAndAuthorizePrescription(req);
    buildPrescriptionPdfStream(prescription, res);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createPrescription,
  getMyPrescriptions,
  getPatientMedicalHistory,
  getPrescriptionById,
  downloadPrescriptionPdf,
};

