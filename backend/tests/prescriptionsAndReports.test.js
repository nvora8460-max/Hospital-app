const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Appointment = require('../src/models/Appointment');
const Notification = require('../src/models/Notification');
const { processDueReminders } = require('../src/services/reminderService');

function futureDateStr(daysAhead) {
  const dt = new Date(Date.now() + daysAhead * 86400000);
  return dt.toISOString().slice(0, 10);
}

describe('Prescriptions, PDF Download, Reminders & Admin Reports', () => {
  it('enforces prescription privacy, generates PDF, processes reminders, and computes admin analytics', async () => {
    await User.create({
      name: 'Admin',
      email: 'admin@rx.test',
      password: 'Password123!',
      role: 'admin',
    });
    const adminToken = (
      await request(app).post('/api/auth/login').send({
        email: 'admin@rx.test',
        password: 'Password123!',
      })
    ).body.token;

    const deptRes = await request(app)
      .post('/api/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Neurology' });

    const docRes = await request(app)
      .post('/api/doctors')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Dr Strange',
        email: 'strange@rx.test',
        password: 'Password123!',
        department: deptRes.body.department._id,
        specialization: 'Neurosurgery',
        experience: 15,
        fee: 200,
        slotDuration: 30,
      });
    const doctorId = docRes.body.doctor._id;

    const doctorToken = (
      await request(app).post('/api/auth/login').send({
        email: 'strange@rx.test',
        password: 'Password123!',
      })
    ).body.token;

    await request(app)
      .put('/api/availability/me')
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({
        schedule: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
          dayOfWeek,
          startTime: '09:00',
          endTime: '17:00',
          breaks: [],
          isActive: true,
        })),
      });

    const p1Token = (
      await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@rx.test',
        password: 'Password123!',
      })
    ).body.token;

    const p2Token = (
      await request(app).post('/api/auth/register').send({
        name: 'Bob',
        email: 'bob@rx.test',
        password: 'Password123!',
      })
    ).body.token;

    const apptRes = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${p1Token}`)
      .send({
        doctorId,
        date: futureDateStr(2),
        startTime: '10:00',
        reason: 'Migraine headaches',
      });
    const appointmentId = apptRes.body.appointment._id;

    // Doctor creates prescription -> appointment auto-completes
    const rxRes = await request(app)
      .post('/api/prescriptions')
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({
        appointmentId,
        diagnosis: 'Tension migraine',
        vitals: { bloodPressure: '118/76', pulse: '68 bpm' },
        medicines: [
          {
            name: 'Sumatriptan',
            dosage: '50 mg',
            frequency: 'As needed at onset',
            duration: '14 days',
          },
        ],
        notes: 'Maintain hydration and regular sleep schedule.',
        followUpDate: futureDateStr(14),
      });

    expect(rxRes.status).toBe(201);
    const rxId = rxRes.body.prescription._id;

    const updatedAppt = await Appointment.findById(appointmentId);
    expect(updatedAppt.status).toBe('completed');

    // Bob (another patient) must NOT access Alice's prescription or PDF
    const bobRead = await request(app)
      .get(`/api/prescriptions/${rxId}`)
      .set('Authorization', `Bearer ${p2Token}`);
    expect(bobRead.status).toBe(403);

    const bobPdf = await request(app)
      .get(`/api/prescriptions/${rxId}/pdf`)
      .set('Authorization', `Bearer ${p2Token}`);
    expect(bobPdf.status).toBe(403);

    // Alice downloads her PDF
    const alicePdf = await request(app)
      .get(`/api/prescriptions/${rxId}/pdf`)
      .set('Authorization', `Bearer ${p1Token}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });

    expect(alicePdf.status).toBe(200);
    expect(alicePdf.headers['content-type']).toContain('application/pdf');
    expect(alicePdf.body.slice(0, 5).toString()).toBe('%PDF-');

    // Admin overview report
    const reportRes = await request(app)
      .get('/api/reports/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(reportRes.status).toBe(200);
    expect(reportRes.body.summary.totalAppointments).toBe(1);
    expect(reportRes.body.summary.completedCount).toBe(1);
    expect(reportRes.body.appointmentsPerDoctor).toHaveLength(1);
    expect(reportRes.body.appointmentsPerDepartment).toHaveLength(1);

    // Reminder processor sends 24h reminder once when appointment is 12h away
    const futureBooked = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${p2Token}`)
      .send({
        doctorId,
        date: futureDateStr(2),
        startTime: '11:00',
      });
    const twelveHoursAhead = new Date(Date.now() + 12 * 3600 * 1000);
    await Appointment.findByIdAndUpdate(futureBooked.body.appointment._id, {
      scheduledAt: twelveHoursAhead,
    });

    const firstRun = await processDueReminders(new Date());
    expect(firstRun.h24Processed).toBe(1);

    const secondRun = await processDueReminders(new Date());
    expect(secondRun.h24Processed).toBe(0);

    const remNotifs = await Notification.find({ type: 'reminder_24h' });
    expect(remNotifs).toHaveLength(1);
  });
});

