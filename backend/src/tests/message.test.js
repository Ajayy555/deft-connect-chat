const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../../app');
const User = require('../models/User');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');

let mongoServer;
let aliceToken, bobToken;
let aliceId, bobId;
let conversationId;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  process.env.MONGO_URI = mongoServer.getUri();
  process.env.JWT_ACCESS_SECRET = 'test_access_secret_12345';
  process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_12345';
  await mongoose.connect(process.env.MONGO_URI);

  await User.create({ name: 'Alice', email: 'alice2@test.com', password: 'Password1', role: 'Employee' });
  await User.create({ name: 'Bob', email: 'bob2@test.com', password: 'Password1', role: 'Employee' });

  const aliceLogin = await request(app).post('/api/auth/login').send({ email: 'alice2@test.com', password: 'Password1' });
  aliceToken = aliceLogin.body.data.accessToken;
  aliceId = aliceLogin.body.data.user._id;

  const bobLogin = await request(app).post('/api/auth/login').send({ email: 'bob2@test.com', password: 'Password1' });
  bobToken = bobLogin.body.data.accessToken;
  bobId = bobLogin.body.data.user._id;

  // Alice creates a direct conversation with Bob
  const convRes = await request(app)
    .post(`/api/conversations/direct/${bobId}`)
    .set('Authorization', `Bearer ${aliceToken}`);
  conversationId = convRes.body.data._id;
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('Message flow', () => {
  let messageId;

  it('Alice can send a message to conversation', async () => {
    const res = await request(app)
      .post(`/api/conversations/${conversationId}/messages`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ type: 'text', text: 'Hello Bob!' });
    expect(res.status).toBe(201);
    expect(res.body.data).toHaveProperty('_id');
    messageId = res.body.data._id;
  });

  it('Message persists after re-fetching', async () => {
    const res = await request(app)
      .get(`/api/conversations/${conversationId}/messages`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(res.status).toBe(200);
    const msgs = res.body.data.messages;
    expect(msgs.some((m) => m._id === messageId)).toBe(true);
  });

  it('Non-member cannot GET messages from conversation', async () => {
    // Create a third user who is NOT in the conversation
    await User.create({ name: 'Charlie', email: 'charlie@test.com', password: 'Password1', role: 'Employee' });
    const charlieLogin = await request(app).post('/api/auth/login').send({ email: 'charlie@test.com', password: 'Password1' });
    const charlieToken = charlieLogin.body.data.accessToken;

    const res = await request(app)
      .get(`/api/conversations/${conversationId}/messages`)
      .set('Authorization', `Bearer ${charlieToken}`);
    expect(res.status).toBe(403);
  });

  it('Non-member cannot POST messages to conversation', async () => {
    const charlieLogin = await request(app).post('/api/auth/login').send({ email: 'charlie@test.com', password: 'Password1' });
    const charlieToken = charlieLogin.body.data.accessToken;

    const res = await request(app)
      .post(`/api/conversations/${conversationId}/messages`)
      .set('Authorization', `Bearer ${charlieToken}`)
      .send({ type: 'text', text: 'I should not be here' });
    expect(res.status).toBe(403);
  });
});
