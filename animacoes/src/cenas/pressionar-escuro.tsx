import { makeScene2D } from '@motion-canvas/2d';
import { escuro } from '../desenhos';
import { pressionar } from './pressionar';

export default makeScene2D(function* (view) {
  yield* pressionar(view, escuro);
});
