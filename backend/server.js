// server.js
const path = require('path');
const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');

const { verifyToken } = require('./middleware/auth');
const authRouter = require('./routes/auth');
const projectsRouter = require('./routes/projects');
const tasksRouter = require('./routes/tasks');
const notificationsRouter = require('./routes/notifications');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.set('io', io);
const PORT = process.env.PORT || 3002;

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRouter);
app.use('/api/projects', projectsRouter);
app.use('/api', tasksRouter); // tasks.js defines its own /projects/:id/tasks and /tasks/:id paths
app.use('/api/notifications', notificationsRouter);

// Serve the frontend (HTML/CSS/JS) from the ../frontend folder
const frontendPath = path.join(__dirname, '..', 'frontend');
app.use(express.static(frontendPath));

// --- Real-time layer ---
// Clients connect, authenticate with their JWT, then join:
//   - a personal room "user:<id>" for notifications
//   - a "project:<id>" room for each board they're currently viewing
io.on('connection', (socket) => {
  socket.on('auth', (token) => {
    const user = verifyToken(token);
    if (user) {
      socket.data.user = user;
      socket.join(`user:${user.id}`);
    }
  });

  socket.on('project:join', (projectId) => {
    if (projectId) socket.join(`project:${projectId}`);
  });

  socket.on('project:leave', (projectId) => {
    if (projectId) socket.leave(`project:${projectId}`);
  });
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
