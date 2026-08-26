/**
 * Seed script — creates the initial Admin user.
 * Run once: node seed.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const { env } = require('./src/config/env');
const User = require('./src/models/User');

const seed = async () => {
  await mongoose.connect(env.MONGO_URI);
  console.log('Connected to MongoDB');

  const existing = await User.findOne({ email: 'admin@teamchat.com' });
  if (existing) {
    console.log('Admin already exists:', existing.email);
    await mongoose.disconnect();
    return;
  }

  const admin = await User.create({
    name: 'Admin User',
    email: 'admin@teamchat.com',
    password: 'Admin@1234',
    role: 'Admin',
  });

  console.log('✅ Admin created successfully:');
  console.log('   Email:    admin@teamchat.com');
  console.log('   Password: Admin@1234');
  console.log('   Role:     Admin');
  console.log('\n⚠️  Change these credentials before deploying to production!');

  await mongoose.disconnect();
};

seed().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
