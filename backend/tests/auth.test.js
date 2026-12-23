const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');

describe('Auth & RBAC', () => {
  it('registers a patient, logs in, and returns profile', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Jane Doe',
      email: 'jane@example.com',
      password: 'Password123!',
      phone: '555-0101',
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.token).toBeTruthy();
    expect(regRes.body.user.role).toBe('patient');
    expect(regRes.body.user.password).toBeUndefined();

    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Jane Two',
      email: 'jane@example.com',
      password: 'Password123!',
    });
    expect(dupRes.status).toBe(409);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'jane@example.com',
      password: 'Password123!',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toBeTruthy();

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('jane@example.com');
  });

  it('prevents patients from creating departments or accessing admin reports', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Patient Zero',
      email: 'p0@example.com',
      password: 'Password123!',
    });
    const token = regRes.body.token;

    const deptRes = await request(app)
      .post('/api/departments')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Oncology' });
    expect(deptRes.status).toBe(403);

    const reportRes = await request(app)
      .get('/api/reports/overview')
      .set('Authorization', `Bearer ${token}`);
    expect(reportRes.status).toBe(403);

    await User.create({
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'Password123!',
      role: 'admin',
    });

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'Password123!',
    });

    const okDept = await request(app)
      .post('/api/departments')
      .set('Authorization', `Bearer ${adminLogin.body.token}`)
      .send({ name: 'Cardiology', description: 'Heart care' });
    expect(okDept.status).toBe(201);
  });
});

