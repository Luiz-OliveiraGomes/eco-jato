import { makeProject } from '@motion-canvas/core';
import enviadoClaro from './cenas/enviado-claro?scene';
import enviadoEscuro from './cenas/enviado-escuro?scene';
import limpandoClaro from './cenas/limpando-claro?scene';
import limpandoEscuro from './cenas/limpando-escuro?scene';
import pressionarClaro from './cenas/pressionar-claro?scene';
import pressionarEscuro from './cenas/pressionar-escuro?scene';

export default makeProject({
  scenes: [enviadoClaro, enviadoEscuro, limpandoClaro, limpandoEscuro, pressionarClaro, pressionarEscuro],
});
