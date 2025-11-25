import { createStore, applyMiddleware, combineReducers } from 'redux';
import createSagaMiddleware from 'redux-saga';
import { roomReducer } from './ducks/room';
import { mediaReducer } from './ducks/media';
import { screenReducer } from './ducks/screen';
import { uiReducer } from './ducks/ui';
import { rootSaga } from './rootSaga';
import { AppState } from './types';

const sagaMiddleware = createSagaMiddleware();

const rootReducer = combineReducers<AppState>({
  room: roomReducer,
  media: mediaReducer,
  screen: screenReducer,
  ui: uiReducer
});

export const store = createStore(rootReducer, applyMiddleware(sagaMiddleware));

// Make store available globally for saga event handlers
(window as any).__REDUX_STORE__ = store;

sagaMiddleware.run(rootSaga);