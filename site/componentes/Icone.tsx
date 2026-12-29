const tracos = {
  seta: 'M7 17 17 7M8.5 7H17v8.5', direita: 'M5 12h14M13 6l6 6-6 6', esquerda: 'M19 12H5M11 6l-6 6 6 6',
  casa: 'M4 11.5 12 5l8 6.5M6 10v9h12v-9M10 19v-5h4v5', pedidos: 'M6 4h12v16l-3-2-3 2-3-2-3 2zM9 9h6M9 13h4',
  agenda: 'M5 6h14v13H5zM5 10.5h14M9 4v4M15 4v4', pessoa: 'M12 12a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2ZM5 20c.8-3.6 3.6-5 7-5s6.200 1.400 7 5',
  sofa: 'M5 12V8.500A2.500 2.500 0 0 1 7.500 6h9A2.500 2.500 0 0 1 19 8.500V12M3 13.500a1.800 1.800 0 0 1 3.600 0V15h10.800v-1.500a1.800 1.800 0 0 1 3.600 0V18H3zM6 18v2M18 18v2',
  gota: 'M12 4c3 4 5.500 6.800 5.500 10a5.500 5.500 0 0 1-11 0C6.500 10.800 9 8 12 4Z', mais: 'M12 6v12M6 12h12', menos: 'M6 12h12',
  fechar: 'M7 7l10 10M17 7 7 17', certo: 'm5.500 12.500 4.200 4.200L18.500 8', camera: 'M4 8h3.500L9 6h6l1.500 2H20v11H4zM12 16.500a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400Z',
  local: 'M12 20.500c4-4.300 6-7.300 6-10a6 6 0 0 0-12 0c0 2.700 2 5.700 6 10ZM12 12.500a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400Z',
  editar: 'M5 19l.8-3.700L15.500 5.600l2.900 2.900-9.700 9.700zM13.500 7.600l2.900 2.900', estrela: 'm12 4.500 2.300 4.800 5.200.700-3.800 3.700.9 5.200L12 16.400l-4.600 2.500.9-5.200L4.500 10l5.200-.700z',
  ajuda: 'M9.300 9.300a2.800 2.800 0 1 1 4 2.600c-.900.500-1.300 1-1.300 2M12 17.200v.1M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', lixo: 'M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12',
  telefone: 'M8.600 4.500H6A1.500 1.500 0 0 0 4.500 6.100C5 13.200 10.800 19 17.900 19.500a1.500 1.500 0 0 0 1.600-1.500v-2.600l-4-1.600-1.700 2.100a12 12 0 0 1-5.700-5.700l2.100-1.700z',
  escudo: 'M12 3.500 5 6v5.500c0 4.300 2.900 7.300 7 9 4.100-1.700 7-4.700 7-9V6zM9 12l2.200 2.200L15.200 10',
  grupo: 'M9 11.500a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400ZM3.500 19c.6-3 2.700-4.700 5.500-4.700s4.900 1.700 5.500 4.700M15.500 5.400a3.200 3.200 0 0 1 0 6M17 14.600c1.900.6 3.100 2.100 3.500 4.400',
  carteira: 'M4.500 7.500h13a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-10a2.500 2.500 0 0 1 2.500-2.500h9M15.500 13.500h.5',
  saida: 'M10 12a3.600 3.600 0 1 0 0-7.200 3.600 3.600 0 0 0 0 7.200ZM3.500 20c.7-3.400 3.300-5.200 6.500-5.200 1 0 1.900.2 2.800.5M16 16l4.500 4.500M20.500 16 16 20.500',
} as const;
export type NomeIcone = keyof typeof tracos;
export function Icone({ nome, tamanho = 22, cheio }: { nome: NomeIcone; tamanho?: number; cheio?: boolean }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill={cheio ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={tracos[nome]} />
    </svg>
  );
}
/** O símbolo é um estudo e ainda precisa de aprovação. */
export function Simbolo({ altura = 30, claro }: { altura?: number; claro?: boolean }) {
  return (
    <svg width={altura * 0.79} height={altura} viewBox="8 0 84 106" aria-hidden>
      <path d="M49 4Q50 3 51 4C62 18 88 43 88 65C88 88 69 104 46 101C59 92 68 72 63 48C55 58 43 59 31 67C26 70 23 75 23 79C14 62 37 44 49 33C33 43 24 54 18 65C17 50 30 27 49 4Z" fill={claro ? '#fff' : '#00565A'} />
      <path d="M13 67C17 92 40 79 56 62C55 77 46 93 31 94C19 95 10 84 13 67Z" fill={claro ? '#54D6CF' : '#19A39E'} />
    </svg>
  );
}
