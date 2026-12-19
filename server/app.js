import express from 'express';
import http from 'node:http';
import { Server as SocketServer } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import authRoutes from './routes/authRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import workspaceRoutes from './routes/workspaceRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import assistantRoutes from './routes/assistantRoutes.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';
import { authenticateSocket, authorizeWorkspaceJoin } from './middleware/socketAuth.js';

export function createApplication() {
  const app = express();
  const httpServer = http.createServer(app);
  const io = new SocketServer(httpServer, {
    cors: { origin: process.env.CLIENT_URL || 'http://localhost:5173' },
  });

  io.use(authenticateSocket);
  io.on('connection', socket => {
    const userRoomReady = socket.join(`user:${String(socket.data.user._id)}`);
    socket.on('workspace:join', async (workspaceId, acknowledge) => {
      try {
        await userRoomReady;
        const result = await authorizeWorkspaceJoin(socket, workspaceId);
        if (!result.joined) {
          socket.emit('workspace:error', { message: result.message });
          if (typeof acknowledge === 'function') acknowledge({ ok: false, message: result.message });
          return;
        }
        if (typeof acknowledge === 'function') acknowledge({ ok: true, workspaceId: result.workspaceId });
      } catch (error) {
        const message = 'Could not authorize workspace access.';
        socket.emit('workspace:error', { message });
        if (typeof acknowledge === 'function') acknowledge({ ok: false, message });
        console.error(error.message);
      }
    });
  });

  app.set('io', io);
  app.use(helmet());
  app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'TaskFlow API',
      database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    });
  });
  app.use('/api/auth', authRoutes);
  app.use('/api/tasks', taskRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/workspaces', workspaceRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/assistant', assistantRoutes);
  app.use(notFound);
  app.use(errorHandler);

  return { app, httpServer, io };
}
