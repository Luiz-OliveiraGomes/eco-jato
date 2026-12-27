import { catalogo, tiposDePeca } from '@/dominio/catalogo';
import type { TipoPeca } from '@/dominio/tipos';
import { Botao, Escolha } from '@/ui';
import { quantosFiltros, semFiltros, type Quando, type Turno } from '../dominio/busca';
import { useBusca } from '../estado/mundo';
import { Folha } from './Folha';

const numero = (v: string) => (v === '-' ? null : Number(v));
export function FolhaDeFiltros({ aberta, aoFechar, quantos, comPreco }: { aberta: boolean; aoFechar: () => void; quantos: number; comPreco: boolean }) {
  const { filtros: f, filtrar } = useBusca();
  return (
    <Folha
      aberta={aberta} titulo="Filtros" aoFechar={aoFechar}
      rodape={
        <>
          <Botao testID="ver-filtrados" titulo={quantos ? `Ver ${quantos} ${quantos === 1 ? 'profissional' : 'profissionais'}` : 'Ninguém com estes filtros'} desligado={!quantos} porque="Tire um filtro" onPress={aoFechar} />
          {quantosFiltros(f) > 0 && <Botao tipo="texto" titulo="Limpar filtros" onPress={() => filtrar(semFiltros)} />}
        </>
      }>
      <Escolha<Quando> titulo="Dia" itens={[{ valor: 'qualquer', nome: 'Qualquer' }, { valor: 'amanha', nome: 'Até amanhã' }, { valor: 'semana', nome: 'Em 7 dias' }]} marcados={[f.quando]} aoMudar={(quando) => filtrar({ quando })} />
      <Escolha<Turno> titulo="Turno" itens={[{ valor: 'qualquer', nome: 'Qualquer' }, { valor: 'manha', nome: 'Manhã' }, { valor: 'tarde', nome: 'Tarde' }]} marcados={[f.turno]} aoMudar={(turno) => filtrar({ turno })} />
      <Escolha titulo="Distância estimada" itens={[{ valor: '-', nome: 'Qualquer' }, { valor: '3', nome: 'Até 3 km' }, { valor: '6', nome: 'Até 6 km' }]} marcados={[f.kmMax === null ? '-' : String(f.kmMax)]} aoMudar={(v) => filtrar({ kmMax: numero(v) })} />
      <Escolha titulo="Nota" itens={[{ valor: '-', nome: 'Qualquer' }, { valor: '4.5', nome: '4,5 ou mais' }, { valor: '4.8', nome: '4,8 ou mais' }]} marcados={[f.notaMin === null ? '-' : String(f.notaMin)]} aoMudar={(v) => filtrar({ notaMin: numero(v) })} />
      {comPreco && <Escolha titulo="Valor do pedido" itens={[{ valor: '-', nome: 'Qualquer' }, { valor: '15000', nome: 'Até R$ 150' }, { valor: '20000', nome: 'Até R$ 200' }, { valor: '30000', nome: 'Até R$ 300' }]} marcados={[f.precoMax === null ? '-' : String(f.precoMax)]} aoMudar={(v) => filtrar({ precoMax: numero(v) })} />}
      <Escolha titulo="Especialidade" itens={[{ valor: '-', nome: 'Todas' }, ...tiposDePeca.map((t) => ({ valor: t as string, nome: catalogo[t].nome }))]} marcados={[f.especialidade ?? '-']} aoMudar={(v) => filtrar({ especialidade: v === '-' ? null : (v as TipoPeca) })} />
    </Folha>
  );
}
