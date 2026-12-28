import { makeScene2D } from '@motion-canvas/2d';
import { claro } from '../desenhos';
import { limpando } from './limpando';

export default makeScene2D(function* (view) {
  yield* limpando(view, claro);
});
