const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Notification = require('../src/models/Notification');

function futureDateStr(daysAhead) {
  const dt = new Date(Date.now() + daysAhead * 86400000);
  return dt.toISOString().slice(0, 10);
}

async function setupDoctorAndUsers() {
  await User.create({
    name: 'Admin',
    email: 'admin@hosp.test',
    password: 'Password123!',
    role: 'admin',
  });
  const adminLogin = await request(app).post('/api/auth/login').send({
    email: 'admin@hosp.test',
    password: 'Password123!',
  });
  const adminToken = adminLogin.body.token;

  const deptRes = await request(app)
    .post('/api/departments')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'Cardiology' });
  const departmentId = deptRes.body.department._id;

  const docRes = await request(app)
    .post('/api/doctors')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      name: 'Dr House',
      email: 'house@hosp.test',
      password: 'Password123!',
      department: departmentId,
      specialization: 'Diagnostics',
      experience: 12,
      fee: 120,
      slotDuration: 30,
    });
  const doctorId = docRes.body.doctor._id;

  // Enable all 7 days 09:00-12:00 with break 10:30-11:00 so any future date works
  const docLogin = await request(app).post('/api/auth/login').send({
    email: 'house@hosp.test',
    password: 'Password123!',
  });
  const doctorToken = docLogin.body.token;

  const schedule = [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
    dayOfWeek,
    startTime: '09:00',
    endTime: '12:00',
    breaks: [{ startTime: '10:30', endTime: '11:00' }],
    isActive: true,
  }));

  await request(app)
    .put('/api/availability/me')
    .set('Authorization', `Bearer ${doctorToken}`)
    .send({ schedule });

  const p1Res = await request(app).post('/api/auth/register').send({
    name: 'Patient One',
    email: 'p1@hosp.test',
    password: 'Password123!',
  });
  const p2Res = await request(app).post('/api/auth/register').send({
    name: 'Patient Two',
    email: 'p2@hosp.test',
    password: 'Password123!',
  });

  return {
    adminToken,
    doctorToken,
    doctorId,
    patient1Token: p1Res.body.token,
    patient2Token: p2Res.body.token,
  };
}

describe('Slot Generation & Booking Engine', () => {
  it('generates slots excluding breaks and leaves, and handles double-booking race condition', async () => {
    const { doctorToken, doctorId, patient1Token, patient2Token } = await setupDoctorAndUsers();
    const targetDate = futureDateStr(3);
    const leaveDate = futureDateStr(4);

    // Verify slots exclude 10:30-11:00 break -> 09:00, 09:30, 10:00, 11:00, 11:30 (5 slots)
    const slotsRes = await request(app).get(`/api/doctors/${doctorId}/slots?date=${targetDate}`);
    expect(slotsRes.status).toBe(200);
    expect(slotsRes.body.availableSlots.map((s) => s.startTime)).toEqual([
      '09:00',
      '09:30',
      '10:00',
      '11:00',
      '11:30',
    ]);

    // Add full-day leave on leaveDate -> 0 slots
    await request(app)
      .post('/api/availability/leaves')
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({ date: leaveDate, type: 'full-day', reason: 'Conference' });

    const leaveSlotsRes = await request(app).get(`/api/doctors/${doctorId}/slots?date=${leaveDate}`);
    expect(leaveSlotsRes.body.isOnLeave).toBe(true);
    expect(leaveSlotsRes.body.availableSlots).toHaveLength(0);

    // Race condition test: 4 concurrent requests for the exact same slot
    const responses = await Promise.all([
      request(app)
        .post('/api/appointments')
        .set('Authorization', `Bearer ${patient1Token}`)
        .send({ doctorId, date: targetDate, startTime: '09:00', reason: 'Checkup A' }),
      request(app)
        .post('/api/appointments')
        .set('Authorization', `Bearer ${patient2Token}`)
        .send({ doctorId, date: targetDate, startTime: '09:00', reason: 'Checkup B' }),
      request(app)
        .post('/api/appointments')
        .set('Authorization', `Bearer ${patient1Token}`)
        .send({ doctorId, date: targetDate, startTime: '09:00', reason: 'Checkup C' }),
      request(app)
        .post('/api/appointments')
        .set('Authorization', `Bearer ${patient2Token}`)
        .send({ doctorId, date: targetDate, startTime: '09:00', reason: 'Checkup D' }),
    ]);

    const createdCount = responses.filter((r) => r.status === 201).length;
    const conflictCount = responses.filter((r) => r.status === 409).length;
    expect(createdCount).toBe(1);
    expect(conflictCount).toBe(3);

    // Confirmation notification was recorded
    const notifs = await Notification.find({ type: 'booking_confirmation' });
    expect(notifs.length).toBe(1);
    expect(notifs[0].status).toBe('sent');
  });

  it('rejects past dates, supports cancel + rebook, reschedule, and walk-in booking', async () => {
    const { adminToken, doctorId, patient1Token, patient2Token } = await setupDoctorAndUsers();

    // Past date rejection
    const pastRes = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${patient1Token}`)
      .send({ doctorId, date: '2020-01-10', startTime: '09:00' });
    expect(pastRes.status).toBe(400);

    const dateA = futureDateStr(5);
    const bookRes = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${patient1Token}`)
      .send({ doctorId, date: dateA, startTime: '09:30', reason: 'Consultation' });
    expect(bookRes.status).toBe(201);
    const apptId = bookRes.body.appointment._id;

    // Reschedule to 11:00
    const reschedRes = await request(app)
      .patch(`/api/appointments/${apptId}/reschedule`)
      .set('Authorization', `Bearer ${patient1Token}`)
      .send({ date: dateA, startTime: '11:00' });
    expect(reschedRes.status).toBe(200);
    expect(reschedRes.body.appointment.startTime).toBe('11:00');
    const newApptId = reschedRes.body.appointment._id;

    // Old 09:30 slot is now free for patient 2
    const p2BookOld = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${patient2Token}`)
      .send({ doctorId, date: dateA, startTime: '09:30' });
    expect(p2BookOld.status).toBe(201);

    // Cancel rescheduled appointment
    const cancelRes = await request(app)
      .patch(`/api/appointments/${newApptId}/cancel`)
      .set('Authorization', `Bearer ${patient1Token}`)
      .send({ reason: 'Recovered' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.appointment.status).toBe('cancelled');

    // Receptionist/Admin walk-in booking for a brand new walk-in patient
    const walkInRes = await request(app)
      .post('/api/appointments/walk-in')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        doctorId,
        date: dateA,
        startTime: '11:00',
        reason: 'Walk-in fever',
        patient: { name: 'Walk In Guest', email: 'walkin@hosp.test', phone: '555-9999' },
      });
    expect(walkInRes.status).toBe(201);
    expect(walkInRes.body.appointment.isWalkIn).toBe(true);
    expect(walkInRes.body.appointment.status).toBe('confirmed');
  });
});
