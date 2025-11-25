import { takeEvery } from 'redux-saga/effects';

// Action Types
const SET_FULLSCREEN_USER = 'ui/SET_FULLSCREEN_USER';
const CLEAR_FULLSCREEN = 'ui/CLEAR_FULLSCREEN';

// Action Creators
export const setFullscreenUser = (userId: string | null, stream: MediaStream | null) => ({
  type: SET_FULLSCREEN_USER,
  payload: { userId, stream }
});

export const clearFullscreen = () => ({
  type: CLEAR_FULLSCREEN
});

// State Type
export interface UIState {
  fullscreenUserId: string | null;
  fullscreenStream: MediaStream | null;
}

// Initial State
const initialState: UIState = {
  fullscreenUserId: null,
  fullscreenStream: null
};

// Reducer
export function uiReducer(state = initialState, action: any): UIState {
  switch (action.type) {
    case SET_FULLSCREEN_USER:
      return {
        ...state,
        fullscreenUserId: action.payload.userId,
        fullscreenStream: action.payload.stream
      };

    case CLEAR_FULLSCREEN:
      return {
        ...state,
        fullscreenUserId: null,
        fullscreenStream: null
      };

    default:
      return state;
  }
}

// Saga
export function* uiSaga() {
  // No side effects needed for UI state
  yield;
}