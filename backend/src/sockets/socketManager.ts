import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { AuthPayload } from '../middleware/auth';

let io: SocketIOServer | null = null;

export function initSocketIO(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.FRONTEND_URL,
      credentials: true,
    },
  });

  io.use((socket: Socket, next) => {
    const token =
      (socket.handshake.auth?.token as string | undefined) ||
      socket.handshake.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      next(new Error('Authentication required'));
      return;
    }

    try {
      const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AuthPayload;
      socket.data.user = decoded;
      next();
    } catch {
      next(new Error('Invalid or expired socket token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const user = socket.data.user as AuthPayload;
    if (user?.userId) {
      socket.join(`user:${user.userId}`);
    }
    if (user?.institutionId) {
      socket.join(`institution:${user.institutionId}`);
      socket.join(`institution:${user.institutionId}:role:${user.role}`);
    }

    logger.debug('Socket client connected', { userId: user?.userId, role: user?.role });

    socket.on('disconnect', () => {
      logger.debug('Socket client disconnected', { userId: user?.userId });
    });
  });

  return io;
}

export function getIO(): SocketIOServer | null {
  return io;
}

export function emitToUser(userId: string, event: string, payload: unknown): void {
  if (io) {
    io.to(`user:${userId}`).emit(event, payload);
  }
}

export function emitToInstitution(institutionId: string, event: string, payload: unknown): void {
  if (io) {
    io.to(`institution:${institutionId}`).emit(event, payload);
  }
}
