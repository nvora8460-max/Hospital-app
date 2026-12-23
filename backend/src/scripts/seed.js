const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Department = require('../models/Department');
const Doctor = require('../models/Doctor');
const Availability = require('../models/Availability');
const Appointment = require('../models/Appointment');
const Prescription = require('../models/Prescription');
const { buildScheduledAt } = require('../utils/time');

function formatDateOffset(offsetDays) {
  const dt = new Date();
  dt.setDate(dt.getDate() + offsetDays);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function seedDatabase({ silent = false } = {}) {
  const existingUsers = await User.countDocuments();
  if (existingUsers > 0) {
    if (!silent) console.log('[Seed] Database already contains data, skipping.');
    return;
  }

  const departmentsData = [
    { name: 'Cardiology', slug: 'cardiology', description: 'Heart & cardiovascular diagnostics and care', icon: 'HeartPulse' },
    { name: 'General Medicine', slug: 'general-medicine', description: 'Primary care, preventive health & chronic disease management', icon: 'Stethoscope' },
    { name: 'Pediatrics', slug: 'pediatrics', description: 'Child, infant & adolescent healthcare', icon: 'Baby' },
    { name: 'Dermatology', slug: 'dermatology', description: 'Skin, hair, nail & allergy treatments', icon: 'Sparkles' },
    { name: 'Orthopedics', slug: 'orthopedics', description: 'Bone, joint, spine & sports injury care', icon: 'Bone' },
    { name: 'Neurology', slug: 'neurology', description: 'Brain, nerve & migraine care', icon: 'Brain' },
  ];

  const departments = await Department.insertMany(departmentsData);
  const deptBySlug = Object.fromEntries(departments.map((d) => [d.slug, d._id]));

  const admin = await User.create({
    name: 'Clara Vance (Admin)',
    email: 'admin@carepulse.local',
    password: 'Password123!',
    role: 'admin',
    phone: '+1-555-0100',
  });

  const receptionist = await User.create({
    name: 'Samira Patel (Front Desk)',
    email: 'reception@carepulse.local',
    password: 'Password123!',
    role: 'receptionist',
    phone: '+1-555-0101',
  });

  const patient1 = await User.create({
    name: 'Alex Morgan',
    email: 'patient@carepulse.local',
    password: 'Password123!',
    role: 'patient',
    phone: '+1-555-0123',
    dateOfBirth: '1993-05-14',
    gender: 'male',
    bloodGroup: 'O+',
  });

  const patient2 = await User.create({
    name: 'Maya Lin',
    email: 'maya@carepulse.local',
    password: 'Password123!',
    role: 'patient',
    phone: '+1-555-0145',
    dateOfBirth: '1989-11-02',
    gender: 'female',
    bloodGroup: 'A+',
  });

  const doctorSpecs = [
    {
      name: 'Elena Rostova',
      email: 'elena.rostova@carepulse.local',
      department: deptBySlug['cardiology'],
      specialization: 'Interventional Cardiology',
      qualification: 'MD, FACC',
      experience: 14,
      fee: 150,
      slotDuration: 30,
      roomNumber: 'C-204',
      bio: 'Senior cardiologist specializing in preventive cardiology, hypertension, and non-invasive cardiac imaging.',
    },
    {
      name: 'Arjun Mehta',
      email: 'arjun.mehta@carepulse.local',
      department: deptBySlug['general-medicine'],
      specialization: 'Internal Medicine',
      qualification: 'MBBS, MD (Internal Medicine)',
      experience: 11,
      fee: 80,
      slotDuration: 20,
      roomNumber: 'G-102',
      bio: 'Primary care physician focused on metabolic health, diabetes care, and comprehensive annual checkups.',
    },
    {
      name: 'Sophia Chen',
      email: 'sophia.chen@carepulse.local',
      department: deptBySlug['pediatrics'],
      specialization: 'Pediatric Care',
      qualification: 'MD, FAAP',
      experience: 9,
      fee: 100,
      slotDuration: 30,
      roomNumber: 'P-110',
      bio: 'Dedicated pediatrician providing newborn care, childhood immunizations, and developmental guidance.',
    },
    {
      name: 'Marcus Thorne',
      email: 'marcus.thorne@carepulse.local',
      department: deptBySlug['orthopedics'],
      specialization: 'Sports Orthopedics',
      qualification: 'MS (Ortho), Fellowship Sports Med',
      experience: 16,
      fee: 140,
      slotDuration: 30,
      roomNumber: 'O-301',
      bio: 'Orthopedic specialist treating joint injuries, ligament rehabilitation, and chronic back pain.',
    },
    {
      name: 'Nadia Al-Mansoor',
      email: 'nadia.mansoor@carepulse.local',
      department: deptBySlug['dermatology'],
      specialization: 'Clinical Dermatology',
      qualification: 'MD (Dermatology)',
      experience: 8,
      fee: 110,
      slotDuration: 20,
      roomNumber: 'D-212',
      bio: 'Board-certified dermatologist treating eczema, acne, skin allergies, and dermatologic screenings.',
    },
    {
      name: 'David Kim',
      email: 'david.kim@carepulse.local',
      department: deptBySlug['neurology'],
      specialization: 'Clinical Neurology',
      qualification: 'MD, PhD (Neurology)',
      experience: 13,
      fee: 160,
      slotDuration: 45,
      roomNumber: 'N-405',
      bio: 'Neurologist specializing in migraine management, nerve conduction diagnostics, and sleep neurology.',
    },
  ];

  const doctors = [];
  for (const spec of doctorSpecs) {
    const docUser = await User.create({
      name: spec.name,
      email: spec.email,
      password: 'Password123!',
      role: 'doctor',
      phone: '+1-555-0200',
    });

    const doctor = await Doctor.create({
      user: docUser._id,
      department: spec.department,
      specialization: spec.specialization,
      qualification: spec.qualification,
      experience: spec.experience,
      fee: spec.fee,
      slotDuration: spec.slotDuration,
      roomNumber: spec.roomNumber,
      bio: spec.bio,
    });

    // Available Monday through Saturday (1..6)
    const schedule = [1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
      doctor: doctor._id,
      dayOfWeek,
      startTime: '09:00',
      endTime: '17:00',
      breaks: [{ startTime: '13:00', endTime: '14:00' }],
      isActive: true,
    }));
    await Availability.insertMany(schedule);
    doctors.push(doctor);
  }

  // Create sample past, today, and upcoming appointments for rich UI & reports
  const pastDate1 = formatDateOffset(-5);
  const pastDate2 = formatDateOffset(-2);
  const pastDate3 = formatDateOffset(-1);
  const futureDate1 = formatDateOffset(2);
  const futureDate2 = formatDateOffset(4);

  const completedAppt = await Appointment.create({
    patient: patient1._id,
    doctor: doctors[0]._id,
    date: pastDate1,
    startTime: '10:00',
    endTime: '10:30',
    scheduledAt: buildScheduledAt(pastDate1, '10:00', 0),
    status: 'completed',
    reason: 'Routine cardiac checkup and blood pressure review',
    bookedBy: patient1._id,
  });

  await Prescription.create({
    appointment: completedAppt._id,
    patient: patient1._id,
    doctor: doctors[0]._id,
    diagnosis: 'Mild essential hypertension — well controlled with lifestyle adjustments',
    vitals: { bloodPressure: '128/82 mmHg', temperature: '98.4 F', pulse: '72 bpm', weight: '74 kg' },
    medicines: [
      {
        name: 'Amlodipine',
        dosage: '5 mg',
        frequency: 'Once daily (morning)',
        duration: '30 days',
        instructions: 'Take after breakfast with water',
      },
      {
        name: 'Omega-3 Fish Oil',
        dosage: '1000 mg',
        frequency: 'Once daily',
        duration: '30 days',
        instructions: 'Take with evening meal',
      },
    ],
    notes: 'Reduce dietary sodium below 2g/day. 30 minutes brisk walking 5 days a week.',
    followUpDate: formatDateOffset(25),
  });

  await Appointment.create([
    {
      patient: patient2._id,
      doctor: doctors[1]._id,
      date: pastDate2,
      startTime: '11:00',
      endTime: '11:20',
      scheduledAt: buildScheduledAt(pastDate2, '11:00', 0),
      status: 'completed',
      reason: 'Annual physical exam',
      bookedBy: patient2._id,
    },
    {
      patient: patient2._id,
      doctor: doctors[2]._id,
      date: pastDate3,
      startTime: '14:00',
      endTime: '14:30',
      scheduledAt: buildScheduledAt(pastDate3, '14:00', 0),
      status: 'cancelled',
      reason: 'Pediatric consultation',
      bookedBy: patient2._id,
      cancelledBy: patient2._id,
      cancelledAt: new Date(),
      cancellationReason: 'Schedule conflict',
    },
    {
      patient: patient1._id,
      doctor: doctors[3]._id,
      date: pastDate2,
      startTime: '15:00',
      endTime: '15:30',
      scheduledAt: buildScheduledAt(pastDate2, '15:00', 0),
      status: 'no-show',
      reason: 'Knee stiffness evaluation',
      bookedBy: receptionist._id,
      isWalkIn: false,
    },
    {
      patient: patient1._id,
      doctor: doctors[1]._id,
      date: futureDate1,
      startTime: '10:00',
      endTime: '10:20',
      scheduledAt: buildScheduledAt(futureDate1, '10:00', 0),
      status: 'booked',
      reason: 'Follow-up lab work review',
      bookedBy: patient1._id,
    },
    {
      patient: patient2._id,
      doctor: doctors[4]._id,
      date: futureDate2,
      startTime: '11:20',
      endTime: '11:40',
      scheduledAt: buildScheduledAt(futureDate2, '11:20', 0),
      status: 'confirmed',
      reason: 'Seasonal skin rash consultation',
      bookedBy: admin._id,
      isWalkIn: true,
    },
  ]);

  if (!silent) {
    console.log('[Seed] Seeded departments, 6 doctors, admin, receptionist, patients, and sample appointments.');
  }
}

if (require.main === module) {
  connectDB()
    .then(() => seedDatabase({ silent: false }))
    .then(() => disconnectDB())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Seed] Error:', err);
      process.exit(1);
    });
}

module.exports = { seedDatabase };

