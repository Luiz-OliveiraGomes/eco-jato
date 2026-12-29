import type { TipoPeca } from '@/dominio/tipos';

/** O que a pessoa manda para virar parceira. O documento e a selfie só servem para a conferência e saem depois da decisão. */
export type TipoDeProva = 'rosto' | 'documento_frente' | 'documento_verso' | 'selfie' | 'trabalho' | 'equipamento';
export const provas: Record<TipoDeProva, { nome: string; min: number; max: number }> = {
  rosto: { nome: 'Foto do perfil', min: 0, max: 1 },
  documento_frente: { nome: 'Frente do documento', min: 1, max: 1 },
  documento_verso: { nome: 'Verso do documento', min: 1, max: 1 },
  selfie: { nome: 'Selfie com o documento', min: 1, max: 1 },
  trabalho: { nome: 'Trabalhos', min: 2, max: 6 },
  equipamento: { nome: 'Equipamentos', min: 1, max: 4 },
};
export const tiposDeProva = Object.keys(provas) as TipoDeProva[];
/** Apagadas assim que a empresa decide, qualquer que seja a resposta. */
export const provasDeIdentidade: TipoDeProva[] = ['documento_frente', 'documento_verso', 'selfie'];
export type ProvaEnviada = { id: string; tipo: TipoDeProva };

export const equipamentos = [
  { valor: 'extratora', nome: 'Extratora' }, { valor: 'aspirador', nome: 'Aspirador' }, { valor: 'vapor', nome: 'Limpadora a vapor' },
  { valor: 'escova', nome: 'Escova elétrica' }, { valor: 'secador', nome: 'Secador' }, { valor: 'produtos', nome: 'Produtos próprios' }, { valor: 'transporte', nome: 'Transporte próprio' },
];
export const experiencias = [{ valor: 'comecando', nome: 'Menos de 1 ano' }, { valor: 'ate3', nome: 'De 1 a 3 anos' }, { valor: 'mais3', nome: 'Mais de 3 anos' }];
export const nomeDoEquipamento = (v: string) => equipamentos.find((x) => x.valor === v)?.nome ?? v;
export const nomeDaExperiencia = (v: string) => experiencias.find((x) => x.valor === v)?.nome ?? '';

/** O que quem aprova precisa ter olhado. Sem todas, o servidor não aprova. */
export const conferencias = [
  { valor: 'rosto', nome: 'O rosto da selfie é o do documento' },
  { valor: 'dados', nome: 'Nome e CPF são os do documento' },
  { valor: 'trabalho', nome: 'Trabalhos e equipamentos convencem' },
  { valor: 'conversa', nome: 'Já falei com a pessoa' },
];

export type DadosDaCandidatura = {
  nome: string; sobre: string; celular: string; bairro: string; cidade: string; alcanceKm: number; especialidades: TipoPeca[]; dias: number[]; inicio: number; fim: number;
  nomeCompleto: string; cpf: string; experiencia: string; referencias: string; equipamentos: string[];
};
export type SituacaoDaCandidatura = 'em_analise' | 'ajustes' | 'aprovado' | 'recusado';
export type Decisao = Exclude<SituacaoDaCandidatura, 'em_analise'>;
/** `versao` muda a cada envio: ninguém aprova uma coisa olhando outra. */
export type Candidatura = {
  id: string; situacao: SituacaoDaCandidatura; motivo: string | null; versao: number; enviadaEm: string; dados: DadosDaCandidatura; provas: ProvaEnviada[];
  decisao: { por: string; em: string } | null;
};
/** Como a empresa vê. */
export type CandidaturaDaGestao = Candidatura & { /** O celular é o mesmo confirmado por código. */ celularConfirmado: boolean; cpfRepetido: boolean };

/** Os dois últimos números do CPF são uma conta sobre os outros nove. */
export function cpfValido(v: string) {
  if (!/^\d{11}$/.test(v) || /^(\d)\1+$/.test(v)) return false;
  const digito = (n: number) => { const r = [...v.slice(0, n)].reduce((s, d, i) => s + Number(d) * (n + 1 - i), 0) * 10 % 11; return r === 10 ? 0 : r; };
  return digito(9) === Number(v[9]) && digito(10) === Number(v[10]);
}
export const formatarCpf = (v: string) => v.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3}\.\d{3})(\d)/, '$1.$2').replace(/^(\d{3}\.\d{3}\.\d{3})(\d)/, '$1-$2');
/** Quantas ainda faltam deste tipo. */
export const faltamProvas = (enviadas: { tipo: TipoDeProva }[], tipo: TipoDeProva) => Math.max(0, provas[tipo].min - enviadas.filter((p) => p.tipo === tipo).length);
