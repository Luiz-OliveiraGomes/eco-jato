import { ErroApp } from '@/dominio/erro';
import { conferencias, cpfValido, equipamentos, experiencias, faltamProvas, provas as regrasDasProvas, provasDeIdentidade, tiposDeProva, type Candidatura, type CandidaturaDaGestao, type DadosDaCandidatura, type Decisao, type ProvaEnviada, type SituacaoDaCandidatura, type TipoDeProva } from '@/parceiros/dominio/candidatura';
import { soNumeros } from '@/dominio/area';
import { codigo, lerFicha, lista, objeto, texto } from './ler.ts';
import type { BancoDePedidos, criarPedidos } from './pedidos.ts';

type Dep = { banco: BancoDePedidos; agora(): number; novoId(): string; pedidos: ReturnType<typeof criarPedidos> };
type Linha = { id: string; conta: string; situacao: SituacaoDaCandidatura; versao: number; corpo: string };
type Corpo = Pick<Candidatura, 'motivo' | 'enviadaEm' | 'dados' | 'provas' | 'decisao'> & { parceiro?: string };

const DIA = 86_400_000;
const limites = { porDia: 40, guardadas: 30, tamanho: 1_900_000 };
const incompleto = () => new ErroApp('CADASTRO_INCOMPLETO');

/** O que chega do aplicativo. `lerFicha` confere bairro, peças, dias e horas, igual ao cadastro feito pela empresa. */
export function lerCandidatura(v: unknown): DadosDaCandidatura {
  const d = objeto(v), { ficha, celular } = lerFicha({ ...d, folgas: [] }), { dias, inicio, fim } = ficha.disponibilidade;
  const nomeCompleto = texto(d.nomeCompleto, 100).replace(/\s+/g, ' '), cpf = soNumeros(texto(d.cpf, 20), 11);
  const tem = equipamentos.map((x) => x.valor).filter((x) => lista(d.equipamentos, 20).includes(x));
  const experiencia = experiencias.find((x) => x.valor === d.experiencia)?.valor;
  if (!/\S \S/.test(nomeCompleto) || !cpfValido(cpf) || !tem.length || !experiencia) throw incompleto();
  return {
    nome: ficha.nome, sobre: ficha.sobre, celular, bairro: ficha.bairro, cidade: texto(d.cidade, 60), alcanceKm: ficha.alcanceKm, especialidades: ficha.especialidades, dias, inicio, fim,
    nomeCompleto, cpf, experiencia, referencias: texto(d.referencias, 400), equipamentos: tem,
  };
}

/** Quem quer ser parceiro manda; os donos conferem e decidem. As fotos só abrem para eles. */
export function criarCandidaturas({ banco, agora, novoId, pedidos }: Dep) {
  const um = <T,>(sql: string, ...v: unknown[]) => banco.prepare(sql).bind(...v).first<T>();
  const comando = (sql: string, ...v: unknown[]) => banco.prepare(sql).bind(...v);
  const ler = ({ id, situacao, versao, corpo }: Linha): Candidatura => {
    const { motivo, enviadaEm, dados, provas, decisao } = JSON.parse(corpo) as Corpo;
    return { id, situacao, versao, motivo, enviadaEm, dados, provas, decisao };
  };
  const marcas = (l: unknown[]) => l.map(() => '?').join(', ');

  return {
    /** A própria pessoa. Nulo: ainda não mandou. */
    async minha(conta: string) {
      const l = await um<Linha>('SELECT * FROM candidaturas WHERE conta = ?', conta);
      return l && ler(l);
    },
    /** `corpo`: JPEG em base64. Repetir o mesmo id não guarda outra. */
    async guardarProva(conta: string, id: string, tipo: unknown, corpo: string) {
      const qual = tiposDeProva.find((t) => t === tipo);
      if (!qual || !id || corpo.length > (qual === 'rosto' ? 200_000 : limites.tamanho) || !/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(corpo)) throw incompleto();
      const minha = await um<Linha>('SELECT * FROM candidaturas WHERE conta = ?', conta);
      if (minha && minha.situacao !== 'ajustes') throw new ErroApp('MUDANCA_NAO_PERMITIDA');
      // Foto que ficou para trás, sem cadastro mandado, não fica guardada.
      await comando('DELETE FROM provas WHERE criada < ? AND conta NOT IN (SELECT conta FROM candidaturas)', agora() - DIA).run();
      const gravou = await um(
        `INSERT INTO provas (id, conta, tipo, criada, corpo) SELECT ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM provas WHERE conta = ?) < ? AND (SELECT COUNT(*) FROM provas WHERE conta = ? AND criada > ?) < ?
         ON CONFLICT (id) DO NOTHING RETURNING id`, id, conta, qual, agora(), corpo, conta, limites.guardadas, conta, agora() - DIA, limites.porDia);
      if (!gravou && !(await um('SELECT id FROM provas WHERE id = ? AND conta = ? AND tipo = ?', id, conta, qual))) throw new ErroApp('MUITAS_TENTATIVAS');
    },
    async enviar(conta: string, dados: DadosDaCandidatura, ids: string[]) {
      const quais = [...new Set(ids.filter(Boolean))];
      if (!quais.length) throw incompleto();
      const minhas = ((await banco.batch([comando('SELECT id, tipo FROM provas WHERE conta = ? ORDER BY criada', conta)]))[0] as { results: ProvaEnviada[] }).results;
      const mandadas = quais.map((id) => minhas.find((p) => p.id === id));
      if (mandadas.some((p) => !p)) throw incompleto();
      const provas = mandadas.map((p) => ({ id: p!.id, tipo: p!.tipo }));
      if (tiposDeProva.some((t) => faltamProvas(provas, t) || provas.filter((p) => p.tipo === t).length > regrasDasProvas[t].max)) throw incompleto();
      const corpo: Corpo = { motivo: null, enviadaEm: new Date(agora()).toISOString(), dados, provas, decisao: null };
      // Só entra nova ou no lugar da que voltou para ajuste.
      const l = await um<Linha>(
        `INSERT INTO candidaturas (conta, id, situacao, versao, cpf, corpo) VALUES (?, ?, 'em_analise', 1, ?, ?)
         ON CONFLICT (conta) DO UPDATE SET situacao = 'em_analise', versao = versao + 1, cpf = excluded.cpf, corpo = excluded.corpo WHERE candidaturas.situacao = 'ajustes' RETURNING *`, conta, novoId(), dados.cpf, JSON.stringify(corpo));
      if (!l) throw new ErroApp('MUDANCA_NAO_PERMITIDA');
      await comando(`DELETE FROM provas WHERE conta = ? AND id NOT IN (${marcas(quais)})`, conta, ...quais).run();
      return ler(l);
    },

    async todas(): Promise<CandidaturaDaGestao[]> {
      const { results } = (await banco.batch([comando(
        `SELECT c.*, contas.celular AS confirmado, (SELECT COUNT(*) FROM candidaturas o WHERE o.cpf = c.cpf AND o.cpf <> '' AND o.id <> c.id) AS iguais
         FROM candidaturas c LEFT JOIN contas ON contas.id = c.conta WHERE c.versao > ? ORDER BY c.rowid DESC`, 0)]))[0] as { results: (Linha & { confirmado: string | null; iguais: number })[] };
      return results.map((l) => { const c = ler(l); return { ...c, celularConfirmado: !!c.dados.celular && l.confirmado === c.dados.celular, cpfRepetido: l.iguais > 0 }; });
    },
    async prova(id: string) {
      const p = await um<{ corpo: string }>('SELECT corpo FROM provas WHERE id = ?', id);
      if (!p) throw new ErroApp('NAO_ENCONTRADO');
      return p.corpo;
    },
    /** Um dono basta. Fica escrito quem decidiu; o documento e a selfie saem na mesma hora. */
    async decidir(dono: { id: string; nome: string }, id: string, versao: unknown, para: unknown, motivo: string, conferido: unknown[]) {
      const decisao = (['aprovado', 'ajustes', 'recusado'] as Decisao[]).find((x) => x === para);
      if (!decisao || (decisao !== 'aprovado' && motivo.length < 3) || (decisao === 'aprovado' && conferencias.some((c) => !conferido.includes(c.valor)))) throw incompleto();
      const l = await um<Linha>('SELECT * FROM candidaturas WHERE id = ?', id);
      if (!l) throw new ErroApp('NAO_ENCONTRADO');
      const antes = JSON.parse(l.corpo) as Corpo;
      const sai: TipoDeProva[] = decisao === 'aprovado' ? [...provasDeIdentidade, 'rosto'] : decisao === 'recusado' ? tiposDeProva : [];
      const corpo: Corpo = {
        ...antes, motivo: decisao === 'aprovado' ? null : motivo, decisao: { por: dono.nome, em: new Date(agora()).toISOString() }, provas: antes.provas.filter((p) => !sai.includes(p.tipo)),
        ...(decisao === 'recusado' && { dados: { ...antes.dados, cpf: '' } }),
      };
      // Dois donos ao mesmo tempo, ou a pessoa mandou de novo: só a primeira decisão, sobre o que foi visto, vale.
      const foi = await um('UPDATE candidaturas SET situacao = ?, corpo = ?, cpf = ? WHERE id = ? AND situacao = ? AND versao = ? RETURNING id', decisao, JSON.stringify(corpo), corpo.dados.cpf, id, 'em_analise', Number(versao) || 0);
      if (!foi) throw new ErroApp('MUDANCA_NAO_PERMITIDA');
      if (decisao === 'aprovado') {
        try {
          const rosto = antes.provas.find((p) => p.tipo === 'rosto');
          const foto = rosto ? (await um<{ corpo: string }>('SELECT corpo FROM provas WHERE id = ?', rosto.id))?.corpo : '';
          const novo = await pedidos.gestao.salvarParceiro(dono.id, '', lerFicha({ ...antes.dados, folgas: [] }), foto ?? '');
          await comando('UPDATE candidaturas SET corpo = ? WHERE id = ?', JSON.stringify({ ...corpo, parceiro: novo.id }), id).run();
        } catch (e) {
          await comando('UPDATE candidaturas SET situacao = ?, corpo = ? WHERE id = ?', 'em_analise', l.corpo, id).run();
          throw e;
        }
      }
      if (sai.length) await comando(`DELETE FROM provas WHERE conta = ? AND tipo IN (${marcas(sai)})`, l.conta, ...sai).run();
    },
  };
}
export const lerIds = (v: unknown) => lista(v, 40).map(codigo);
