import { Server, Socket } from 'socket.io';
import { Room, ServerToClientEvents, ClientToServerEvents } from '../types';

const rooms = new Map<string, Room>();
const socketToUser = new Map<string, { userId: string; roomId: string }>();

const MAX_PARTICIPANTS = 4;
const AVAILABLE_POSITIONS = [1, 2, 3, 4];

export function setupRoomHandlers(
    io: Server<ClientToServerEvents, ServerToClientEvents>,
    socket: Socket<ClientToServerEvents, ServerToClientEvents>
) {

    socket.on('get-available-positions', (roomId: string) => {
        console.log(`Getting available positions for room ${roomId}`);

        if (!rooms.has(roomId)) {
            rooms.set(roomId, {
                id: roomId,
                users: new Set(),
                screenSharingUserId: null,
                userPositions: new Map()
            });
        }

        const room = rooms.get(roomId)!;
        const takenPositions = Array.from(room.userPositions.values());
        const availablePositions = AVAILABLE_POSITIONS.filter(pos => !takenPositions.includes(pos));

        console.log(`Room ${roomId} - Taken: ${takenPositions}, Available: ${availablePositions}`);
        socket.emit('available-positions', availablePositions);
    });

    socket.on('join-room', (roomId: string, userId: string, position: number) => {
        console.log(`User ${userId} (socket: ${socket.id}) trying to join room ${roomId} at position ${position}`);

        if (!rooms.has(roomId)) {
            rooms.set(roomId, {
                id: roomId,
                users: new Set(),
                screenSharingUserId: null,
                userPositions: new Map()
            });
        }

        const room = rooms.get(roomId)!;

        if (room.users.size >= MAX_PARTICIPANTS) {
            console.log(`Room ${roomId} is full (${room.users.size}/${MAX_PARTICIPANTS}). Rejecting user ${userId}`);
            socket.emit('room-full', {
                message: `Room is full. Maximum participants: ${MAX_PARTICIPANTS}`
            });
            return;
        }

        const takenPositions = Array.from(room.userPositions.values());
        if (takenPositions.includes(position)) {
            console.log(`Position ${position} is already taken in room ${roomId}`);
            socket.emit('position-taken', {
                message: `Position ${position} is already taken. Please select another position.`
            });
            return;
        }

        socketToUser.set(socket.id, { userId, roomId });

        const existingUsers = Array.from(room.users).map(uid => ({
            userId: uid,
            position: room.userPositions.get(uid) || 0
        }));

        socket.join(roomId);
        room.users.add(userId);
        room.userPositions.set(userId, position);

        if (existingUsers.length > 0) {
            console.log(`Sending ${existingUsers.length} existing users to ${userId}`);
            socket.emit('get-room-users', existingUsers);
        }

        socket.to(roomId).emit('user-joined', userId, position);

        console.log(`✅ Room ${roomId} now has ${room.users.size}/${MAX_PARTICIPANTS} users at positions: ${Array.from(room.userPositions.entries()).map(([u, p]) => `${u}:${p}`).join(', ')}`);
    });

    socket.on('leave-room', (roomId: string) => {
        const userInfo = socketToUser.get(socket.id);
        if (userInfo) {
            handleUserLeave(socket, roomId, userInfo.userId);
            socketToUser.delete(socket.id);
        }
    });

    socket.on('disconnect', () => {
        console.log(`Socket ${socket.id} disconnected`);

        const userInfo = socketToUser.get(socket.id);
        if (userInfo) {
            handleUserLeave(socket, userInfo.roomId, userInfo.userId);
            socketToUser.delete(socket.id);
        }
    });

    socket.on('start-screen-share', (roomId: string, userId: string) => {
        const room = rooms.get(roomId);
        if (!room) {
            console.error(`Room ${roomId} not found`);
            return;
        }

        if (room.screenSharingUserId !== null) {
            console.log(`❌ Screen share rejected: ${room.screenSharingUserId} is already sharing (requested by ${userId})`);
            socket.emit('screen-share-rejected', {
                message: 'Another user is already sharing their screen. Please wait until they finish.'
            });
            return;
        }

        room.screenSharingUserId = userId;
        io.to(roomId).emit('screen-share-started', userId);
        console.log(`✅ User ${userId} started screen sharing in room ${roomId}`);
    });

    socket.on('stop-screen-share', (roomId: string) => {
        const room = rooms.get(roomId);
        if (!room) return;

        const userId = room.screenSharingUserId;
        room.screenSharingUserId = null;

        if (userId) {
            io.to(roomId).emit('screen-share-stopped', userId);
            console.log(`User ${userId} stopped screen sharing in room ${roomId}`);
        }
    });
}

function handleUserLeave(socket: Socket, roomId: string, userId: string) {
    const room = rooms.get(roomId);
    if (!room) return;

    socket.leave(roomId);
    room.users.delete(userId);
    room.userPositions.delete(userId);

    socket.to(roomId).emit('user-left', userId);

    if (room.screenSharingUserId === userId) {
        room.screenSharingUserId = null;
        socket.to(roomId).emit('screen-share-stopped', userId);
    }

    console.log(`User ${userId} left room ${roomId}. Remaining users: ${room.users.size}`);

    if (room.users.size === 0) {
        rooms.delete(roomId);
        console.log(`Room ${roomId} deleted (empty)`);
    }
}