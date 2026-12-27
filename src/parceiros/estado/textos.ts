import { textoDaSituacao } from '@/dominio/situacao';
import { textoComParceiro } from '../dominio/nomes';
import { useParceiros } from './mundo';

export const useTextoDaSituacao = () => (useParceiros((s) => s.ligado) ? textoComParceiro : textoDaSituacao);
