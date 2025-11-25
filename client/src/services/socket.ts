import { io, Socket } from 'socket.io-client';
import { SERVER_CONFIG } from '../config';

interface ServerToClientEvents {
    'user-joined': (userId: string, position: number) => void;
    'user-left': (userId: string) => void;
    'screen-share-started': (userId: string) => void;
    'screen-share-stopped': (userId: string) => void;
    'get-room-users': (users: Array<{ userId: string; position: number }>) => void;
    'room-full': (data: { message: string }) => void;
    'screen-share-rejected': (data: { message: string }) => void;
    'available-positions': (positions: number[]) => void;
    'position-taken': (data: { message: string }) => void;
}

interface ClientToServerEvents {
    'join-room': (roomId: string, userId: string, position: number) => void;
    'leave-room': (roomId: string) => void;
    'start-screen-share': (roomId: string, userId: string) => void;
    'stop-screen-share': (roomId: string) => void;
    'get-available-positions': (roomId: string) => void;
}

class SocketService {
    private socket: Socket<ServerToClientEvents, ClientToServerEvents> | null = null;

    connect(): Socket<ServerToClientEvents, ClientToServerEvents> {
        if (!this.socket) {
            this.socket = io(SERVER_CONFIG.socketUrl, {
                transports: ['websocket', 'polling']
            });

            this.socket.on('connect', () => {
                console.log('Socket.IO connected:', this.socket?.id);
            });

            this.socket.on('disconnect', () => {
                console.log('Socket.IO disconnected');
            });

            this.socket.on('connect_error', (error) => {
                console.error('Socket.IO connection error:', error);
            });
        }

        return this.socket;
    }

    getSocket(): Socket<ServerToClientEvents, ClientToServerEvents> | null {
        return this.socket;
    }

    disconnect() {
        if (this.socket) {
            this.socket.disconnect();
            this.socket = null;
        }
    }
}

export const socketService = new SocketService();