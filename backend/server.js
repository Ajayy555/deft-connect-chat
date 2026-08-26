require('dotenv').config();
const http = require('http');
const { Server } = require('socket.io');
const app = require('./app');
const connectDB = require('./src/config/db');
const initSockets = require('./src/sockets');
const { env } = require('./src/config/env');

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: env.FRONTEND_ORIGIN,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  pingTimeout: 60000,
  pingInterval: 25000,
});

// Set io on app so routes/controllers can access req.app.get('io')
app.set('io', io);

// Initialize socket handlers
initSockets(io);

const start = async () => {
  await connectDB();
  server.listen(env.PORT, () => {
    console.log(`Server running on http://localhost:${env.PORT} [${env.NODE_ENV}]`);
  });
};

start().catch((err) => {
  console.error('Startup error:', err);
  process.exit(1);
});

module.exports = { server, io }; // Exported for tests
// Restart trigger 4
