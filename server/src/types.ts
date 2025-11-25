export interface User {
    id: string;
    roomId: string;
}

export interface Room {
    id: string;
    users: Set<string>;
    screenSharingUserId: string | null;
    userPositions: Map<string, number>; // ДОБАВИТЬ ЭТО
}

export interface ServerToClientEvents {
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

export interface ClientToServerEvents {
    'join-room': (roomId: string, userId: string, position: number) => void;
    'leave-room': (roomId: string) => void;
    'start-screen-share': (roomId: string, userId: string) => void;
    'stop-screen-share': (roomId: string) => void;
    'get-available-positions': (roomId: string) => void;
}