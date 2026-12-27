import { diasDisponiveis, janelaLivre, janelasDoDia, nomeDoDia, textoDaJanela } from '@/dominio/agenda';

const agora = new Date(2026, 11, 28, 9, 0); // segunda, 9h

test('oferece só janelas em que o serviço inteiro cabe no expediente', () => {
  expect(janelasDoDia('2026-12-29', [], 120, agora).map((j) => j.inicio)).toEqual([480, 600, 780, 900]);
  expect(janelasDoDia('2026-12-29', [], 150, agora).map((j) => j.inicio)).toEqual([480, 600, 780]);
});

test('não oferece horário que encoste em outra visita', () => {
  const ocupado = [{ data: '2026-12-29', inicio: 600, fim: 780 }];
  expect(janelasDoDia('2026-12-29', ocupado, 60, agora).map((j) => j.inicio)).toEqual([480, 780, 900]);
  expect(janelasDoDia('2026-12-29', ocupado, 120, agora).map((j) => j.inicio)).toEqual([780, 900]);
});

test('visita de outro dia não ocupa o dia pedido', () => {
  const ocupado = [{ data: '2026-12-30', inicio: 480, fim: 1080 }];
  expect(janelasDoDia('2026-12-29', ocupado, 60, agora)).toHaveLength(4);
});

test('hoje respeita a antecedência de duas horas', () => {
  expect(janelasDoDia('2026-12-28', [], 60, agora).map((j) => j.inicio)).toEqual([780, 900]);
});

test('não há visita no domingo nem em dia que já passou', () => {
  expect(janelasDoDia('2027-01-03', [], 60, agora)).toEqual([]);
  expect(janelasDoDia('2026-12-26', [], 60, agora)).toEqual([]);
});

test('lista os próximos dias, inclusive os cheios, para a pessoa entender a agenda', () => {
  const cheio = [{ data: '2026-12-29', inicio: 480, fim: 1080 }];
  const dias = diasDisponiveis(cheio, 60, agora, 7);
  expect(dias).toHaveLength(7);
  expect(dias[1]).toEqual({ data: '2026-12-29', janelas: [] });
});

test('confere se uma janela continua livre', () => {
  const j = { data: '2026-12-29', inicio: 480, fim: 540 };
  expect(janelaLivre(j, [], 60, agora)).toBe(true);
  expect(janelaLivre(j, [{ data: '2026-12-29', inicio: 480, fim: 600 }], 60, agora)).toBe(false);
});

test('escreve datas do jeito que se fala', () => {
  expect(nomeDoDia('2026-12-28', agora)).toBe('Hoje');
  expect(nomeDoDia('2026-12-29', agora)).toBe('Amanhã');
  expect(nomeDoDia('2026-12-31', agora)).toBe('Quinta, 31 de dezembro');
  expect(textoDaJanela({ data: '2026-12-29', inicio: 480, fim: 540 })).toBe('entre 8h e 9h');
});
