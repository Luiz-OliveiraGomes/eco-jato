import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { useCores, type Cores } from './tema';

export type NomeIcone = ComponentProps<typeof MaterialCommunityIcons>['name'];
export function Icone({ nome, cor = 'texto', tamanho = 24 }: { nome: NomeIcone; cor?: keyof Cores; tamanho?: number }) {
  const cores = useCores();
  return <MaterialCommunityIcons name={nome} size={tamanho} color={cores[cor]} accessible={false} importantForAccessibility="no" />;
}
