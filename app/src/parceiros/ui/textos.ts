import { horaCurta, nomeDoDia } from '@/dominio/agenda';
import type { Profissional } from '../dominio/busca';

export { curto, desde } from '@/dominio/precos';
export const proximaTexto = (p: Pick<Profissional, 'proxima'>) =>
  p.proxima ? `${nomeDoDia(p.proxima.data, new Date()).split(',')[0]}, ${horaCurta(p.proxima.inicio)}` : 'Agenda cheia';
