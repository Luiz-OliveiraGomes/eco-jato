export type Causa = 'bebida' | 'gordura' | 'urina' | 'tinta' | 'nao_sei';
export type TecidoSos = 'tecido' | 'couro' | 'nao_sei';
export type Tempo = 'agora' | 'hoje' | 'antiga';
export type Orientacao = { caminho: 'agora' | 'avaliacao'; faca: string[]; evite: string[]; revisada: boolean };

/**
 * Só gestos conservadores, sem produto nem calor.
 * `revisada` continua falso até a Eco Jato aprovar os textos.
 */
export function orientar({ causa, tecido, tempo }: { causa: Causa; tecido: TecidoSos; tempo: Tempo }): Orientacao {
  const evite = ['Esfregar', 'Produto de limpeza', 'Secador ou sol forte'];
  if (tecido !== 'tecido') evite.push('Molhar a peça');
  if (tempo === 'antiga')
    return { caminho: 'avaliacao', faca: ['Deixe a mancha como está', 'Tire uma foto com luz do dia'], evite, revisada: false };
  const faca = ['Encoste um pano branco, limpo e seco'];
  if (causa === 'gordura') faca.push('Retire o excesso com uma colher, sem apertar');
  else if (causa === 'tinta') faca.push('Trabalhe da borda para o centro');
  else faca.push('Pressione de leve e troque o lado do pano');
  faca.push('Tire uma foto com luz do dia');
  return { caminho: 'agora', faca, evite, revisada: false };
}
