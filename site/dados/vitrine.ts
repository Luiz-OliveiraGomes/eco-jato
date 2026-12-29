/**
 * O que é real e entra aos poucos: trabalhos e avaliações. Lista vazia, seção escondida.
 * Os arquivos ficam em `public/trabalhos`. Só publicar foto, vídeo ou nome com autorização do cliente.
 */
export type Trabalho = { legenda: string } & (
  | { tipo: 'foto'; arquivo: string }
  | { tipo: 'video'; arquivo: string; capa: string }
  /** `empilhar`: para fotos quadradas, uma sobre a outra. */
  | { tipo: 'antes-depois'; antes: string; depois: string; empilhar?: boolean }
);
/** Fotos publicadas pela Eco Jato no perfil do Google, recortadas em 28/12/2026. */
export const trabalhos: Trabalho[] = [
  { tipo: 'antes-depois', antes: 'banco-traseiro-antes.webp', depois: 'banco-traseiro-depois.webp', legenda: 'Banco traseiro de carro' },
  { tipo: 'foto', arquivo: 'profissional.webp', legenda: 'Limpeza de um sofá com extratora' },
  { tipo: 'antes-depois', empilhar: true, antes: 'poltrona-antes.webp', depois: 'poltrona-depois.webp', legenda: 'Poltronas' },
  { tipo: 'foto', arquivo: 'colchao.webp', legenda: 'Colchão e equipamentos' },
  { tipo: 'antes-depois', antes: 'banco-frente-antes.webp', depois: 'banco-frente-depois.webp', legenda: 'Banco da frente de carro' },
  { tipo: 'antes-depois', empilhar: true, antes: 'banco-tecido-antes.webp', depois: 'banco-tecido-depois.webp', legenda: 'Banco de tecido' },
];

/** Texto igual ao que o cliente escreveu. Pode ser um trecho. */
export type Avaliacao = { nome: string; nota: 1 | 2 | 3 | 4 | 5; texto: string };
export const avaliacoes: Avaliacao[] = [
  { nome: 'Déborah C.', nota: 5, texto: 'Colchão limpo melhora até o sono.' },
  { nome: 'Carla A.', nota: 5, texto: 'Meu sofá ficou impecável, já fiz outras vezes e indico.' },
];
/** Nota geral e endereço do perfil no Google. Conferido em 28/12/2026: não atualiza sozinho. */
export const google = { nota: 5, total: 49, link: 'https://share.google/zTmdTiogABBhu6WNX' };
