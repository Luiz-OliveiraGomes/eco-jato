import { makeScene2D } from '@motion-canvas/2d';
import { escuro } from '../desenhos';
import { enviado } from './enviado';

export default makeScene2D(function* (view) {
  yield* enviado(view, escuro);
});
