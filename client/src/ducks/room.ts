import { call, put, takeEvery, select } from 'redux-saga/effects';
import { RoomState, AppState, User } from '../types';
import { socketService } from '../services/socket';
import { peerService } from '../services/peer';
import { remoteScreenShareStarted, remoteScreenShareStopped } from './screen';

// Action Types
const JOIN_ROOM = 'room/JOIN_ROOM';
const JOIN_ROOM_SUCCESS = 'room/JOIN_ROOM_SUCCESS';
const LEAVE_ROOM = 'room/LEAVE_ROOM';
const USER_JOINED = 'room/USER_JOINED';
const USER_LEFT = 'room/USER_LEFT';
const ADD_USER_STREAM = 'room/ADD_USER_STREAM';
const REMOVE_USER_STREAM = 'room/REMOVE_USER_STREAM';
const ROOM_FULL_ERROR = 'room/ROOM_FULL_ERROR';
const CLEAR_ERROR = 'room/CLEAR_ERROR';
const SET_POSITION = 'room/SET_POSITION';

// Action Creators
export const joinRoom = (roomId: string, userId: string, position: number) => ({
    type: JOIN_ROOM,
    payload: { roomId, userId, position }
});

export const joinRoomSuccess = (roomId: string, userId: string) => ({
    type: JOIN_ROOM_SUCCESS,
    payload: { roomId, userId }
});

export const leaveRoom = () => ({
    type: LEAVE_ROOM
});

export const userJoined = (userId: string, position: number) => ({
    type: USER_JOINED,
    payload: { userId, position }
});

export const userLeft = (userId: string) => ({
    type: USER_LEFT,
    payload: { userId }
});

export const addUserStream = (userId: string, stream: MediaStream, type: 'camera' | 'screen') => ({
    type: ADD_USER_STREAM,
    payload: { userId, stream, type }
});

export const removeUserStream = (userId: string, type: 'camera' | 'screen') => ({
    type: REMOVE_USER_STREAM,
    payload: { userId, type }
});

export const roomFullError = (message: string) => ({
    type: ROOM_FULL_ERROR,
    payload: { message }
});

export const clearError = () => ({
    type: CLEAR_ERROR
});

export const setPosition = (position: number) => ({
    type: SET_POSITION,
    payload: { position }
});

// Initial State
const initialState: RoomState = {
    roomId: null,
    userId: null,
    users: {},
    isJoined: false,
    error: null,
    selectedPosition: null
};

// Reducer
export function roomReducer(state = initialState, action: any): RoomState {
    switch (action.type) {
        case JOIN_ROOM_SUCCESS:
            return {
                ...state,
                roomId: action.payload.roomId,
                userId: action.payload.userId,
                isJoined: true,
                error: null
            };

        case USER_JOINED:
            return {
                ...state,
                users: {
                    ...state.users,
                    [action.payload.userId]: {
                        id: action.payload.userId,
                        cameraStream: null,
                        screenStream: null,
                        position: action.payload.position
                    }
                }
            };

        case USER_LEFT:
            const { [action.payload.userId]: removed, ...remainingUsers } = state.users;
            return {
                ...state,
                users: remainingUsers
            };

        case ADD_USER_STREAM:
            const user = state.users[action.payload.userId] || {
                id: action.payload.userId,
                cameraStream: null,
                screenStream: null,
                position: 0
            };

            return {
                ...state,
                users: {
                    ...state.users,
                    [action.payload.userId]: {
                        ...user,
                        [action.payload.type === 'camera' ? 'cameraStream' : 'screenStream']: action.payload.stream
                    }
                }
            };

        case REMOVE_USER_STREAM:
            const existingUser = state.users[action.payload.userId];
            if (!existingUser) return state;

            return {
                ...state,
                users: {
                    ...state.users,
                    [action.payload.userId]: {
                        ...existingUser,
                        [action.payload.type === 'camera' ? 'cameraStream' : 'screenStream']: null
                    }
                }
            };

        case ROOM_FULL_ERROR:
            return {
                ...state,
                error: action.payload.message,
                isJoined: false
            };

        case CLEAR_ERROR:
            return {
                ...state,
                error: null
            };

        case SET_POSITION:
            return {
                ...state,
                selectedPosition: action.payload.position
            };

        case LEAVE_ROOM:
            return initialState;

        default:
            return state;
    }
}

// Sagas
function* handleJoinRoom(action: ReturnType<typeof joinRoom>) {
    const { roomId, userId, position } = action.payload;

    try {
        // Initialize peer connection
        yield call([peerService, peerService.initialize], userId);

        // Get store dispatch for socket event handlers
        const dispatch = (window as any).__REDUX_STORE__?.dispatch;
        const getState = (window as any).__REDUX_STORE__?.getState;

        // Setup incoming stream handler
        peerService.setOnIncomingStream((fromUserId, stream, type) => {
            console.log('🎬 Adding incoming stream from:', fromUserId, 'type:', type);
            if (dispatch) {
                dispatch(addUserStream(fromUserId, stream, type));
            }
        });

        // Setup stream removal handler
        peerService.setOnStreamRemoved((fromUserId, type) => {
            console.log('🗑️ Removing stream from:', fromUserId, 'type:', type);
            if (dispatch) {
                dispatch(removeUserStream(fromUserId, type));
            }
        });

        // Connect socket
        const socket = socketService.connect();

        // Setup socket listeners
        socket.on('user-joined', (newUserId: string, newUserPosition: number) => {
            console.log('User joined:', newUserId, 'at position:', newUserPosition);
            if (dispatch) {
                dispatch(userJoined(newUserId, newUserPosition));

                // Automatically call the new user if we have a stream
                if (getState) {
                    const state = getState();
                    const localStream = state.media?.localStream;

                    if (localStream) {
                        console.log('Calling new user:', newUserId);
                        const peerCall = peerService.callPeer(newUserId, localStream, 'camera');
                        if (peerCall) {
                            peerCall.on('stream', (remoteStream: MediaStream) => {
                                console.log('Received stream from new user:', newUserId);
                                dispatch(addUserStream(newUserId, remoteStream, 'camera'));
                            });

                            peerCall.on('error', (error: any) => {
                                console.error('Call error with new user', newUserId, error);
                            });
                        }
                    }
                }
            }
        });

        socket.on('user-left', (leftUserId: string) => {
            console.log('User left:', leftUserId);
            peerService.closeConnection(leftUserId);
            if (dispatch) {
                dispatch(userLeft(leftUserId));
            }
        });

        socket.on('get-room-users', (users: Array<{ userId: string; position: number }>) => {
            console.log('Existing users in room:', users);
            if (dispatch) {
                users.forEach((user) => {
                    dispatch(userJoined(user.userId, user.position));
                });
            }
        });

        socket.on('screen-share-started', (sharingUserId: string) => {
            console.log('Remote user started screen share:', sharingUserId);
            if (dispatch) {
                dispatch(remoteScreenShareStarted(sharingUserId));
            }
        });

        socket.on('screen-share-stopped', (stoppedUserId: string) => {
            console.log('Remote user stopped screen share:', stoppedUserId);
            if (dispatch) {
                dispatch(remoteScreenShareStopped(stoppedUserId));
                // Remove screen stream from state
                dispatch(removeUserStream(stoppedUserId, 'screen'));
            }
        });

        socket.on('room-full', (data: { message: string }) => {
            console.log('❌ Room is full:', data.message);
            if (dispatch) {
                dispatch(roomFullError(data.message));
            }
            // Отключаемся от сокета
            peerService.destroy();
            socketService.disconnect();
        });

        socket.on('screen-share-rejected', (data: { message: string }) => {
            console.log('❌ Screen share rejected:', data.message);
            alert(data.message);
        });

        // Join room via socket WITH POSITION
        socket.emit('join-room', roomId, userId, position);

        yield put(joinRoomSuccess(roomId, userId));
    } catch (error) {
        console.error('Error joining room:', error);
    }
}

function* handleLeaveRoom() {
    const state: AppState = yield select();
    const { roomId } = state.room;

    if (roomId) {
        const socket = socketService.getSocket();
        socket?.emit('leave-room', roomId);
    }

    // Cleanup
    peerService.destroy();
    socketService.disconnect();
}

export function* roomSaga() {
    yield takeEvery(JOIN_ROOM, handleJoinRoom);
    yield takeEvery(LEAVE_ROOM, handleLeaveRoom);
}