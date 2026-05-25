const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const http = require('http');
const { Server } = require('socket.io');

dotenv.config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*', // For dev
    methods: ['GET', 'POST']
  }
});

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

app.get('/', (req, res) => {
  res.send('ChatSphere Backend API');
});

const userRoutes = require('./routes/userRoutes');
const chatRoutes = require('./routes/chatRoutes');
const messageRoutes = require('./routes/messageRoutes');
const storyRoutes = require('./routes/storyRoutes');

app.use('/api/user', userRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/message', messageRoutes);
app.use('/api/story', storyRoutes);

// Track online users: Map<SocketId, UserId>
const onlineUsers = new Map();

// Basic Socket.IO setup
io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);

  // When a user logs in (identifies themselves)
  socket.on('user_join', (userId) => {
    socket.join(userId); // Join a room for personal notifications
    onlineUsers.set(socket.id, userId);
    console.log(`User ${userId} joined their personal room`);
    
    // Broadcast updated online users to everyone
    io.emit('online_users', Array.from(new Set(onlineUsers.values())));
  });

  socket.on('join_chat', (chatId) => {
    socket.join(chatId);
    console.log(`User ${socket.id} joined chat: ${chatId}`);
  });

  socket.on('send_message', (data) => {
    console.log(`Sending message in chat ${data.chatId}`);
    
    // Emit to the chat room for anyone actively looking at the chat
    socket.in(data.chatId).emit('receive_message', data);

    if (!data.message || !data.message.chat || !data.message.chat.participants) {
      return console.log("Message data missing participants for personal push notifications");
    }
    
    // Push notify all participants in their personal rooms
    data.message.chat.participants.forEach(participant => {
      if (participant._id === data.message.sender._id) return;
      console.log(`Pushing message to user: ${participant._id}`);
      socket.in(participant._id).emit('receive_message', data);
    });
  });

  socket.on('typing', (data) => {
    socket.to(data.chatId).emit('typing_indicator', data);
  });

  // WebRTC Signaling Events
  socket.on('call_user', (data) => {
    console.log(`User ${data.from} is calling ${data.userToCall}`);
    socket.in(data.userToCall).emit('incoming_call', {
      from: data.from,
      callerName: data.callerName,
      callerAvatar: data.callerAvatar,
      isVideo: data.isVideo,
      chatId: data.chatId
    });
  });

  socket.on('webrtc_signal', (data) => {
    socket.in(data.to).emit('webrtc_signal', {
      from: data.from,
      signal: data.signal
    });
  });

  socket.on('reject_call', (data) => {
    socket.in(data.to).emit('call_rejected', { from: data.from });
  });

  socket.on('end_call', (data) => {
    socket.in(data.to).emit('call_ended', { from: data.from });
  });

  socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.id}`);
    onlineUsers.delete(socket.id);
    io.emit('online_users', Array.from(new Set(onlineUsers.values())));
  });
});

const PORT = process.env.PORT || 5000;

// Connect to MongoDB if URI is provided, else wait
if (process.env.MONGODB_URI) {
  mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('Connected to MongoDB');
    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err);
  });
} else {
  console.log('No MONGODB_URI provided in .env. Server will run without DB.');
  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT} (No DB)`);
  });
}
