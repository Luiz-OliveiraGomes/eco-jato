/** A volta do Google, da Apple e do Facebook chega como link. Quem trata é a tela de entrada, que já está aberta. */
export const redirectSystemPath = ({ path }: { path: string; initial: boolean }) => (/(^|\/)entrar(\?|$)/.test(path) ? '/' : path);
