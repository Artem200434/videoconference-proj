import { all, fork } from 'redux-saga/effects';
import { roomSaga } from './ducks/room';
import { mediaSaga } from './ducks/media';
import { screenSaga } from './ducks/screen';

export function* rootSaga() {
  yield all([
    fork(roomSaga),
    fork(mediaSaga),
    fork(screenSaga)
  ]);
}