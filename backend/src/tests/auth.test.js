const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../../app');
const User = require('../models/User');

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  process.env.MONGO_URI = mongoServer.getUri();
  process.env.JWT_ACCESS_SECRET = 'test_access_secret_12345';
  process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_12345';
  await mongoose.connect(process.env.MONGO_URI);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

afterEach(async () => {
  await User.deleteMany({});
});

describe('POST /api/auth/login', () => {
  it('should return 401 for non-existent user', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ghost@example.com', password: 'Password1' });
    expect(res.status).toBe(401);
  });

  it('should return 401 for wrong password', async () => {
    await User.create({ name: 'Alice', email: 'alice@test.com', password: 'Password1', role: 'Employee' });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@test.com', password: 'WrongPass1' });
    expect(res.status).toBe(401);
  });

  it('should return 200 and tokens on valid login', async () => {
    await User.create({ name: 'Bob', email: 'bob@test.com', password: 'Password1', role: 'Admin' });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'bob@test.com', password: 'Password1' });
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('accessToken');
    expect(res.body.data.user).toHaveProperty('role', 'Admin');
    // Refresh token should be in httpOnly cookie, not body
    expect(res.body.data).not.toHaveProperty('refreshToken');
  });

  it('should set refreshToken httpOnly cookie', async () => {
    await User.create({ name: 'Carol', email: 'carol@test.com', password: 'Password1', role: 'Employee' });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'carol@test.com', password: 'Password1' });
    expect(res.headers['set-cookie']).toBeDefined();
    const cookie = res.headers['set-cookie'][0];
    expect(cookie).toMatch(/refreshToken=/);
    expect(cookie).toMatch(/HttpOnly/i);
  });
});

describe('POST /api/auth/refresh', () => {
  it('should return 401 without a refresh cookie', async () => {
    const res = await request(app).post('/api/auth/refresh');
    expect(res.status).toBe(401);
  });

  it('should rotate refresh token and return new access token', async () => {
    await User.create({ name: 'Dave', email: 'dave@test.com', password: 'Password1', role: 'Employee' });
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'dave@test.com', password: 'Password1' });

    const cookie = loginRes.headers['set-cookie'][0];

    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', cookie);

    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data).toHaveProperty('accessToken');
  });
});

describe('POST /api/auth/logout', () => {
  it('should clear the refresh cookie', async () => {
    await User.create({ name: 'Eve', email: 'eve@test.com', password: 'Password1', role: 'Employee' });
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'eve@test.com', password: 'Password1' });

    const cookie = loginRes.headers['set-cookie'][0];
    const accessToken = loginRes.body.data.accessToken;

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('Cookie', cookie);

    expect(logoutRes.status).toBe(200);
    // Verify refresh token is invalidated
    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', cookie);
    expect(refreshRes.status).toBe(401);
  });
});
