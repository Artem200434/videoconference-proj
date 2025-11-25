import { call, put, takeEvery, select } from 'redux-saga/effects';
import { ScreenState, AppState } from '../types';
import { socketService } from '../services/socket';
import { peerService } from '../services/peer';

// Action Types
const START_SCREEN_SHARE = 'screen/START_SCREEN_SHARE';
const START_SCREEN_SHARE_SUCCESS = 'screen/START_SCREEN_SHARE_SUCCESS';
const START_SCREEN_SHARE_FAILURE = 'screen/START_SCREEN_SHARE_FAILURE';
const STOP_SCREEN_SHARE = 'screen/STOP_SCREEN_SHARE';
const REMOTE_SCREEN_SHARE_STARTED = 'screen/REMOTE_SCREEN_SHARE_STARTED';
const REMOTE_SCREEN_SHARE_STOPPED = 'screen/REMOTE_SCREEN_SHARE_STOPPED';

// Action Creators
export const startScreenShare = () => ({
    type: START_SCREEN_SHARE
});

export const startScreenShareSuccess = (stream: MediaStream) => ({
    type: START_SCREEN_SHARE_SUCCESS,
    payload: { stream }
});

export const startScreenShareFailure = (error: string) => ({
    type: START_SCREEN_SHARE_FAILURE,
    payload: { error }
});

export const stopScreenShare = () => ({
    type: STOP_SCREEN_SHARE
});

export const remoteScreenShareStarted = (userId: string) => ({
    type: REMOTE_SCREEN_SHARE_STARTED,
    payload: { userId }
});

export const remoteScreenShareStopped = (userId: string) => ({
    type: REMOTE_SCREEN_SHARE_STOPPED,
    payload: { userId }
});

// Initial State
const initialState: ScreenState = {
    localScreenStream: null,
    isSharing: false,
    sharingUserId: null
};

// Reducer
export function screenReducer(state = initialState, action: any): ScreenState {
    switch (action.type) {
        case START_SCREEN_SHARE_SUCCESS:
            return {
                ...state,
                localScreenStream: action.payload.stream,
                isSharing: true
            };

        case START_SCREEN_SHARE_FAILURE:
            return {
                ...state,
                localScreenStream: null,
                isSharing: false
            };

        case STOP_SCREEN_SHARE:
            return {
                ...state,
                localScreenStream: null,
                isSharing: false,
                sharingUserId: state.sharingUserId === state.sharingUserId ? null : state.sharingUserId
            };

        case REMOTE_SCREEN_SHARE_STARTED:
            return {
                ...state,
                sharingUserId: action.payload.userId
            };

        case REMOTE_SCREEN_SHARE_STOPPED:
            return {
                ...state,
                sharingUserId: null
            };

        default:
            return state;
    }
}

// Helper: Get display media
function getDisplayMedia(): Promise<MediaStream> {
    return navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false
    });
}

// Sagas
function* handleStartScreenShare() {
    let capturedStream: MediaStream | null = null;

    try {
        const state: AppState = yield select();
        const { roomId, userId, users } = state.room;

        if (!roomId || !userId) {
            throw new Error('Not in a room');
        }

        // Get screen stream FIRST
        capturedStream = yield call(getDisplayMedia);

        // Setup one-time listener for rejection BEFORE emitting
        const socket = socketService.getSocket();
        if (!socket) {
            throw new Error('Socket not connected');
        }

        // Create promise to wait for server response
        const serverResponse: boolean = yield new Promise((resolve) => {
            let responded = false;

            // Listen for rejection
            const rejectionHandler = (data: { message: string }) => {
                if (!responded) {
                    responded = true;
                    console.log('❌ Screen share rejected by server:', data.message);
                    alert(data.message);
                    socket.off('screen-share-rejected', rejectionHandler);
                    socket.off('screen-share-started', startedHandler);
                    resolve(false);
                }
            };

            // Listen for success
            const startedHandler = (sharingUserId: string) => {
                if (!responded && sharingUserId === userId) {
                    responded = true;
                    socket.off('screen-share-rejected', rejectionHandler);
                    socket.off('screen-share-started', startedHandler);
                    resolve(true);
                }
            };

            socket.once('screen-share-rejected', rejectionHandler);
            socket.once('screen-share-started', startedHandler);

            // Notify server
            socket.emit('start-screen-share', roomId, userId);

            // Timeout after 3 seconds
            setTimeout(() => {
                if (!responded) {
                    responded = true;
                    socket.off('screen-share-rejected', rejectionHandler);
                    socket.off('screen-share-started', startedHandler);
                    resolve(true); // Assume success if no response
                }
            }, 3000);
        });

        // If rejected, stop the stream and exit
        if (!serverResponse) {
            if (capturedStream) {
                capturedStream.getTracks().forEach((track) => track.stop());
            }
            yield put(startScreenShareFailure('Screen share rejected'));
            return;
        }

        // At this point, capturedStream is guaranteed to be MediaStream
        const stream: MediaStream = capturedStream!;

        // Success! Save stream and call peers
        yield put(startScreenShareSuccess(stream));

        // Call all users with screen stream
        Object.keys(users).forEach((peerId) => {
            const call = peerService.callPeer(peerId, stream, 'screen');
            if (call) {
                call.on('stream', () => {
                    console.log('Remote peer answered screen share:', peerId);
                });
            }
        });

        // Handle when user stops sharing via browser UI
        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack) {
            videoTrack.onended = () => {
                console.log('Screen share ended by user');
                const dispatch = (window as any).__REDUX_STORE__?.dispatch;
                if (dispatch) {
                    dispatch(stopScreenShare());
                }
            };
        }

    } catch (error) {
        console.error('Error starting screen share:', error);
        if (capturedStream) {
            capturedStream.getTracks().forEach((track) => track.stop());
        }
        yield put(startScreenShareFailure((error as Error).message));
    }
}

function* handleStopScreenShare() {
    const state: AppState = yield select();
    const { localScreenStream } = state.screen;
    const { roomId } = state.room;

    if (localScreenStream) {
        localScreenStream.getTracks().forEach((track) => track.stop());
    }

    // Notify server
    if (roomId) {
        const socket = socketService.getSocket();
        socket?.emit('stop-screen-share', roomId);
    }

    // Close screen sharing connections
    const { users } = state.room;
    Object.keys(users).forEach((userId) => {
        peerService.closeConnection(userId, 'screen');
    });
}

export function* screenSaga() {
    yield takeEvery(START_SCREEN_SHARE, handleStartScreenShare);
    yield takeEvery(STOP_SCREEN_SHARE, handleStopScreenShare);
}