/** Cadastra parceiros inventados no servidor deste computador, pela mesma porta da página da empresa. Uso: npm run exemplos */
const servidor = 'http://localhost:8788', empresa = '84900000001';
let cookie = '';
const chamar = async (area, acao, corpo) => {
  const r = await fetch(`${servidor}/api/${area}/${acao}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify(corpo) });
  const v = await r.json();
  if (v.erro) throw new Error(`${area}/${acao}: ${v.erro}`);
  cookie = r.headers.getSetCookie()[0]?.split(';')[0] || cookie;
  return v;
};
const semana = [1, 2, 3, 4, 5], comSabado = [...semana, 6];
const linhas = [
  ['Lia Maresia', 'Capim Macio', 'Natal', 12, ['sofa', 'colchao', 'poltrona', 'tapete', 'cadeira'], comSabado, 480, 900, 'Sofás claros e tecidos delicados.'],
  ['Davi Coqueiral', 'Ponta Negra', 'Natal', 12, ['sofa', 'colchao', 'poltrona', 'cadeirinha', 'cadeira'], semana, 540, 900, 'Limpeza a seco e secagem rápida.'],
  ['Iara Falésia', 'Lagoa Nova', 'Natal', 12, ['sofa', 'colchao', 'poltrona', 'tapete', 'banco', 'cadeirinha', 'cadeira', 'puff', 'outro'], semana, 540, 900, 'Atende todas as peças.'],
  ['Téo Jangada', 'Tirol', 'Natal', 8, ['sofa', 'poltrona', 'tapete'], [1, 2, 3, 4], 780, 900, 'Couro e veludo, sempre à tarde.'],
  ['Raul Maré', 'Potengi', 'Natal', 8, ['sofa', 'colchao', 'poltrona', 'cadeirinha'], comSabado, 480, 900, 'Zona Norte inteira.'],
  ['Ravi Pitangueira', 'Nova Parnamirim', 'Parnamirim', 12, ['sofa', 'colchao', 'poltrona', 'tapete', 'cadeira'], comSabado, 480, 900, 'Condomínios e apartamentos.'],
];
const { id } = await chamar('entrada', 'codigo', { celular: empresa });
const conta = await chamar('entrada', 'confirmar', { id, codigo: '123456' });
if (!conta.nome) await chamar('entrada', 'conta', { nome: 'Eco Jato' });
const ja = new Set((await chamar('gestao', 'parceiros', {})).map((x) => x.parceiro.nome));
for (const [i, [nome, bairro, cidade, alcanceKm, especialidades, dias, inicio, fim, sobre]] of linhas.entries()) {
  if (ja.has(nome)) continue;
  await chamar('gestao', 'parceiro-salvar', { ficha: { nome, bairro, cidade, alcanceKm, especialidades, dias, inicio, fim, sobre, folgas: [], celular: `849000000${50 + i}` } });
  console.log('cadastrado:', nome);
}
