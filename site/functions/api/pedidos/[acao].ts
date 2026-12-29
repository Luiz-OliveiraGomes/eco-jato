import { assuntos } from '@/dominio/assuntos';
import { ErroApp } from '@/dominio/erro';
import { responderOpcoes } from '../../../servidor/chamada.ts';
import { codigo, lerEscolha, lerHorario, lerOnde, lerPecas, lerRascunho, texto } from '../../../servidor/ler.ts';
import { atender } from '../../../servidor/porta.ts';

export const onRequestOptions = responderOpcoes;

/** O que o cliente faz. Cada um só alcança os próprios pedidos. */
export const onRequestPost = atender({
  // Os horários são públicos: a pessoa escolhe antes de confirmar o celular.
  dias: ({ pedidos, corpo }) => pedidos.cliente.dias(lerOnde(corpo)),
  'tem-parceiro': async ({ pedidos, corpo }) => ({ tem: await pedidos.cliente.temQuemAtenda(lerOnde(corpo)) }),
  parceiros: ({ pedidos, corpo }) => pedidos.cliente.profissionais(lerOnde(corpo)),
  'dias-do-parceiro': ({ pedidos, corpo }) => pedidos.cliente.diasDe(codigo(corpo.parceiro), lerPecas(corpo.pecas)),
  'dias-trocar': ({ pedidos, corpo, eu }) => pedidos.cliente.diasParaTrocar(eu().id, codigo(corpo.id), codigo(corpo.parceiro)),
  acompanhar: async ({ pedidos, corpo, eu }) => ({ rede: await pedidos.cliente.acompanhar(eu().id, codigo(corpo.id)) }),
  trocar: ({ pedidos, corpo, eu }) => pedidos.cliente.trocar(eu().id, codigo(corpo.id), lerEscolha(corpo.escolha), corpo.horario ? lerHorario(corpo.horario) : null),
  aprovar: ({ pedidos, corpo, eu }) => pedidos.cliente.aprovar(eu().id, codigo(corpo.id), corpo.sim === true),
  avaliar: ({ pedidos, corpo, eu }) => pedidos.cliente.avaliar(eu().id, codigo(corpo.id), {
    nota: Number.isInteger(corpo.nota) ? (corpo.nota as number) : 0, marcas: (Array.isArray(corpo.marcas) ? corpo.marcas : []).slice(0, 4).map((m) => texto(m, 30)).filter(Boolean), texto: texto(corpo.texto, 280),
  }),
  'dias-remarcar': ({ pedidos, corpo, eu }) => pedidos.cliente.diasParaRemarcar(eu().id, codigo(corpo.id)),
  // Quem entra pelo Google pode olhar tudo, mas só pede visita com um celular confirmado.
  enviar: ({ pedidos, corpo, eu }) => {
    const p = eu();
    if (!p.celular) throw new ErroApp('CELULAR_NAO_CONFIRMADO');
    return pedidos.cliente.enviar(p.id, lerRascunho(corpo.rascunho), lerEscolha(corpo.escolha));
  },
  lista: ({ pedidos, eu }) => pedidos.cliente.pedidos(eu().id),
  um: ({ pedidos, corpo, eu }) => pedidos.cliente.pedido(eu().id, codigo(corpo.id)),
  cancelar: ({ pedidos, corpo, eu }) => pedidos.cliente.cancelar(eu().id, codigo(corpo.id)),
  remarcar: ({ pedidos, corpo, eu }) => pedidos.cliente.remarcar(eu().id, codigo(corpo.id), lerHorario(corpo.horario)),
  aceitar: ({ pedidos, corpo, eu }) => pedidos.cliente.aceitar(eu().id, codigo(corpo.id)),
  divergencia: ({ pedidos, corpo, eu }) => pedidos.cliente.responderDivergencia(eu().id, codigo(corpo.id), corpo.aceita === true),
  ajuda: ({ pedidos, corpo, eu }) => pedidos.cliente.ajuda(eu().id, codigo(corpo.id), assuntos.find((a) => a.valor === corpo.assunto)?.valor ?? 'outro', texto(corpo.texto, 500)),
  moveis: ({ pedidos, eu }) => pedidos.cliente.moveis(eu().id),
  apelido: ({ pedidos, corpo, eu }) => pedidos.cliente.renomearMovel(eu().id, codigo(corpo.id), texto(corpo.apelido, 40) || 'Peça'),
  foto: ({ pedidos, corpo, eu }) => pedidos.cliente.guardarFoto(eu().id, codigo(corpo.id), typeof corpo.corpo === 'string' ? corpo.corpo : ''),
  'ver-foto': async ({ pedidos, corpo, eu }) => { const p = eu(); return { corpo: await pedidos.cliente.foto({ conta: p.id, gestao: p.gestao }, codigo(corpo.id)) }; },
});
