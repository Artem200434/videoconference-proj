import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { ExpressPeerServer } from 'peer';
import cors from 'cors';
import dotenv from 'dotenv';
import { setupRoomHandlers } from './handlers/roomHandlers';
import { ServerToClientEvents, ClientToServerEvents } from './types';

dotenv.config();

// ============================================
// SOCKET.IO SERVER (PORT 3001)
// ============================================
const app = express();
const httpServer = createServer(app);

// Enable CORS
app.use(cors());

// Socket.IO setup with CORS
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  },
  path: '/socket.io',
  transports: ['websocket', 'polling']
});

// Health check endpoint
app.get('/health', (req, res) => {
  const clientsCount = io.sockets.sockets.size;
  res.json({
    status: 'ok',
    clients: clientsCount,
    timestamp: new Date().toISOString()
  });
});

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);

  setupRoomHandlers(io, socket);

  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
});

// ============================================
// PEERJS SERVER (PORT 3002)
// ============================================
const peerApp = express();
const peerHttpServer = createServer(peerApp);

// Enable CORS for PeerJS
peerApp.use(cors());

// PeerJS server setup
const peerServer = ExpressPeerServer(peerHttpServer, {
  path: '/',
  allow_discovery: true
} as any);

peerApp.use('/peerjs', peerServer);

// ============================================
// START BOTH SERVERS
// ============================================
const SOCKET_PORT = process.env.PORT || 3001;
const PEER_PORT = process.env.PEER_PORT || 3002;

httpServer.listen(SOCKET_PORT, () => {
  console.log(`
╔═══════════════════════════════════════════╗
║  Video Conference Server                  ║
║                                           ║
║  Socket.IO Server                         ║
║  Running on http://localhost:${SOCKET_PORT}      ║
║  WebSocket: ws://localhost:${SOCKET_PORT}        ║
║  Health: http://localhost:${SOCKET_PORT}/health  ║
║                                           ║
║  PeerJS Server                            ║
║  Running on http://localhost:${PEER_PORT}      ║
║  Path: http://localhost:${PEER_PORT}/peerjs    ║
╚═══════════════════════════════════════════╝
  `);
});

peerHttpServer.listen(PEER_PORT, () => {
  console.log(`✓ PeerJS server started on port ${PEER_PORT}`);
});

// ============================================
// GRACEFUL SHUTDOWN
// ============================================
const shutdown = () => {
  console.log('\n\nShutting down gracefully...');

  // Close both servers
  httpServer.close(() => {
    console.log('Socket.IO server closed');
  });

  peerHttpServer.close(() => {
    console.log('PeerJS server closed');
  });

  // Wait for both to close, then exit
  setTimeout(() => {
    console.log('All servers closed');
    process.exit(0);
  }, 1000);

  // Force close after 5 seconds
  setTimeout(() => {
    console.error('Forcing shutdown...');
    process.exit(1);
  }, 5000);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
process.on('SIGHUP', shutdown);