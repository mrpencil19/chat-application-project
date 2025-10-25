require('dotenv').config();
const express = require('express');
const http = require('http');
const path = require('path');
const cors = require('cors');
const { Server } = require('socket.io');
const connectDB = require('./config/db');
const authRoutes = require('./routes/auth');
const messageRoutes = require('./routes/messages');
const Message = require('./models/Message');
const jwt = require('jsonwebtoken');
const User = require('./models/User');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || '*',
    methods: ['GET', 'POST']
  }
});

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/auth', authRoutes);
app.use('/api/messages', messageRoutes);

// connect DB then start
connectDB(process.env.MONGO_URI).then(() => {
  const PORT = process.env.PORT || 3000;
  server.listen(PORT, () => console.log(`Server running on ${PORT}`));
});

// Socket authentication helper
const getUserFromToken = async (token) => {
  try {
    if (!token) return null;
    const payload = jwt.verify(token.replace('Bearer ', ''), process.env.JWT_SECRET);
    const user = await User.findById(payload.id).select('-passwordHash');
    return user;
  } catch (err) {
    return null;
  }
};

io.use(async (socket, next) => {
  const token = socket.handshake.auth?.token || socket.handshake.headers['authorization'];
  const user = await getUserFromToken(token);
  if (!user) return next(new Error('unauthorized'));
  socket.user = user;
  next();
});

io.on('connection', (socket) => {
  const user = socket.user;
  console.log(`user connected: ${user.username} (${socket.id})`);

  // join default room
  socket.join('main');

  // broadcast join
  socket.to('main').emit('user:joined', { id: user._id, username: user.username, displayName: user.displayName });

  // handle sending message
  socket.on('message:create', async (payload, ack) => {
    try {
      // payload: { text, room }
      const msg = await Message.create({ from: user._id, text: payload.text, room: payload.room || 'main' });
      const populated = await msg.populate('from', 'username displayName');
      io.to(payload.room || 'main').emit('message:new', populated);
      if (ack) ack({ ok: true });
    } catch (err) {
      console.error(err);
      if (ack) ack({ ok: false, error: 'Failed to save message' });
    }
  });

  socket.on('join', (room) => {
    socket.join(room);
  });

  socket.on('disconnect', () => {
    console.log(`user disconnected: ${user.username} (${socket.id})`);
    socket.to('main').emit('user:left', { id: user._id, username: user.username });
  });
});
