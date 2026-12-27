import { Redirect } from 'expo-router';
import type { ComponentType } from 'react';
import { useParceiros } from './mundo';

/** Com a opção desligada, as rotas novas não existem para quem usa o app. */
export function soComParceiros(Pagina: ComponentType) {
  return function ComParceiros() {
    return useParceiros((s) => s.ligado) ? <Pagina /> : <Redirect href="/" />;
  };
}
