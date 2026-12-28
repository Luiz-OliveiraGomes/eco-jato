import type { Vinculos } from '@/dados/entrada';

const semVinculo: Vinculos = { gestao: false, equipe: false, parceiroId: null };
/** Celulares FICTÍCIOS para experimentar cada papel. Só existem em desenvolvimento. */
export const contasDeTeste = {
  gestao: { celular: '84900000001', nome: 'Gestão', vinculos: { ...semVinculo, gestao: true } },
  parceiro: { celular: '84900000002', nome: 'Lia Maresia', vinculos: { ...semVinculo, parceiroId: 'lia' } },
  equipe: { celular: '84900000003', nome: 'Equipe', vinculos: { ...semVinculo, equipe: true } },
  cliente: { celular: '84900000004', nome: 'Marina', vinculos: semVinculo },
};
export type NomeDeConta = keyof typeof contasDeTeste;
