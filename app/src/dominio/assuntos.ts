export const assuntos = [
  { valor: 'horario', nome: 'Horário' },
  { valor: 'valor', nome: 'Valor' },
  { valor: 'peca', nome: 'Peça' },
  { valor: 'resultado', nome: 'Resultado' },
  { valor: 'outro', nome: 'Outro' },
];
export const nomeDoAssunto = (v: string) => assuntos.find((a) => a.valor === v)?.nome ?? 'Ajuda';
