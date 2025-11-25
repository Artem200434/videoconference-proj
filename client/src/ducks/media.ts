import { call, put, takeEvery, select } from 'redux-saga/effects';
import { MediaState, AppState } from '../types';
import { peerService } from '../services/peer';
import { addUserStream } from './room';

// Action Types
const START_CAMERA = 'media/START_CAMERA';
const START_CAMERA_SUCCESS = 'media/START_CAMERA_SUCCESS';
const START_CAMERA_FAILURE = 'media/START_CAMERA_FAILURE';
const STOP_CAMERA = 'media/STOP_CAMERA';
const TOGGLE_MIC = 'media/TOGGLE_MIC';
const TOGGLE_CAMERA = 'media/TOGGLE_CAMERA';

// Action Creators
export const startCamera = () => ({
    type: START_CAMERA
});

export const startCameraSuccess = (stream: MediaStream) => ({
    type: START_CAMERA_SUCCESS,
    payload: { stream }
});

export const startCameraFailure = (error: string) => ({
    type: START_CAMERA_FAILURE,
    payload: { error }
});

export const stopCamera = () => ({
    type: STOP_CAMERA
});

export const toggleMic = () => ({
    type: TOGGLE_MIC
});

export const toggleCamera = () => ({
    type: TOGGLE_CAMERA
});

// Initial State
const initialState: MediaState = {
    localStream: null,
    isCameraOn: true,
    isMicOn: true
};

// Reducer
export function mediaReducer(state = initialState, action: any): MediaState {
    switch (action.type) {
        case START_CAMERA_SUCCESS:
            return {
                ...state,
                localStream: action.payload.stream
            };

        case STOP_CAMERA:
            return {
                ...state,
                localStream: null,
                isCameraOn: true,
                isMicOn: true
            };

        case TOGGLE_CAMERA:
            return {
                ...state,
                isCameraOn: !state.isCameraOn
            };

        case TOGGLE_MIC:
            return {
                ...state,
                isMicOn: !state.isMicOn
            };

        default:
            return state;
    }
}

// Helper: Get user media
function getUserMedia(): Promise<MediaStream> {
    return navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
    });
}

// Sagas
function* handleStartCamera() {
    try {
        const stream: MediaStream = yield call(getUserMedia);
        yield put(startCameraSuccess(stream));

        // Call existing users in room
        yield call(callExistingUsers, stream);
    } catch (error) {
        console.error('Error starting camera:', error);
        yield put(startCameraFailure((error as Error).message));
    }
}

function* callExistingUsers(stream: MediaStream) {
    const state: AppState = yield select();
    const { users } = state.room;
    const dispatch = (window as any).__REDUX_STORE__?.dispatch;

    console.log('Calling existing users:', Object.keys(users));

    // Call each existing user with camera stream
    Object.keys(users).forEach((userId) => {
        console.log('Initiating call to:', userId);
        const peerCall = peerService.callPeer(userId, stream, 'camera');
        if (peerCall) {
            peerCall.on('stream', (remoteStream: MediaStream) => {
                console.log('Received camera stream from:', userId);
                // Dispatch to Redux!
                if (dispatch) {
                    dispatch(addUserStream(userId, remoteStream, 'camera'));
                }
            });

            peerCall.on('error', (error: any) => {
                console.error('Call error with', userId, error);
            });
        }
    });
}

function* handleStopCamera() {
    const state: AppState = yield select();
    const { localStream } = state.media;

    if (localStream) {
        localStream.getTracks().forEach((track) => track.stop());
    }

    // Close all camera connections
    peerService.closeAllConnections();
}

function* handleToggleCamera() {
    const state: AppState = yield select();
    const { localStream } = state.media;

    if (localStream) {
        localStream.getVideoTracks().forEach((track) => {
            track.enabled = !track.enabled;
        });
    }
}

function* handleToggleMic() {
    const state: AppState = yield select();
    const { localStream } = state.media;

    if (localStream) {
        localStream.getAudioTracks().forEach((track) => {
            track.enabled = !track.enabled;
        });
    }
}

export function* mediaSaga() {
    yield takeEvery(START_CAMERA, handleStartCamera);
    yield takeEvery(STOP_CAMERA, handleStopCamera);
    yield takeEvery(TOGGLE_CAMERA, handleToggleCamera);
    yield takeEvery(TOGGLE_MIC, handleToggleMic);
}