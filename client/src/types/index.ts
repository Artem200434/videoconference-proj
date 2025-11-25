export interface User {
    id: string;
    cameraStream: MediaStream | null;
    screenStream: MediaStream | null;
    position: number; // ДОБАВИТЬ ЭТО
}

export interface RoomState {
    roomId: string | null;
    userId: string | null;
    users: Record<string, User>;
    isJoined: boolean;
    error: string | null;
    selectedPosition: number | null; // ДОБАВИТЬ ЭТО
}

export interface MediaState {
    localStream: MediaStream | null;
    isCameraOn: boolean;
    isMicOn: boolean;
}

export interface ScreenState {
    localScreenStream: MediaStream | null;
    isSharing: boolean;
    sharingUserId: string | null;
}

export interface UIState {
    fullscreenUserId: string | null;
    fullscreenStream: MediaStream | null;
}

export interface AppState {
    room: RoomState;
    media: MediaState;
    screen: ScreenState;
    ui: UIState;
}

export type ConnectionType = 'camera' | 'screen';