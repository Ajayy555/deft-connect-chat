const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../../app');
const User = require('../models/User');

jest.setTimeout(60000);

let mongoServer;
let adminToken;
let employeeToken;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create({
    instance: { launchTimeout: 60000 },
  });
  process.env.MONGO_URI = mongoServer.getUri();
  process.env.JWT_ACCESS_SECRET = 'test_access_secret_12345';
  process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_12345';
  await mongoose.connect(process.env.MONGO_URI);

  await User.create({ name: 'Admin User', email: 'admin@test.com', password: 'Password1', role: 'Admin' });
  await User.create({ name: 'Emp User', email: 'emp@test.com', password: 'Password1', role: 'Employee' });

  const adminLogin = await request(app).post('/api/auth/login').send({ email: 'admin@test.com', password: 'Password1' });
  adminToken = adminLogin.body.data.accessToken;

  const empLogin = await request(app).post('/api/auth/login').send({ email: 'emp@test.com', password: 'Password1' });
  employeeToken = empLogin.body.data.accessToken;
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

describe('RBAC — Admin-only routes', () => {
  it('Employee POST /api/users → 403', async () => {
    const res = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ name: 'New User', email: 'new@test.com', password: 'Password1', role: 'Employee' });
    expect(res.statusCode).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('Admin POST /api/users → 201', async () => {
    const res = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'New User', email: 'new@test.com', password: 'Password1', role: 'Employee' });
    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('Employee DELETE /api/users/:id → 403', async () => {
    const target = await User.create({ name: 'Delete Target', email: 'del@test.com', password: 'Password1', role: 'Employee' });
    const res = await request(app)
      .delete(`/api/users/${target._id}`)
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(res.statusCode).toBe(403);
  });

  it('Employee POST /api/conversations/group → 403', async () => {
    const res = await request(app)
      .post('/api/conversations/group')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ name: 'General', members: [] });
    expect(res.statusCode).toBe(403);
  });
});

describe('RBAC — Authenticated routes (Employee access)', () => {
  it('Employee GET /api/users → 200', async () => {
    const res = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('Unauthenticated GET /api/users → 401', async () => {
    const res = await request(app).get('/api/users');
    expect(res.statusCode).toBe(401);
  });
});
