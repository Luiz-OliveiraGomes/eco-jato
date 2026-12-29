import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { nomeDoDia } from '@/dominio/agenda';
import { mensagemDe } from '@/dominio/erro';
import { useValor } from '@/estado/dinheiro';
import { porQueEspera } from '@/financeiro/saldos';
import { nomeDoGanho } from '@/parceiros/dominio/nomes';
import { parceiros } from '@/parceiros/estado/mundo';
import { doServidor } from '@/parceiros/dominio/regras';
import { useMeuTrabalho } from '@/parceiros/estado/parceiro';
import { LinhaDeValor } from '@/recursos/LinhaDeValor';
import { OlhoDosValores } from '@/recursos/OlhoDosValores';
import { Aviso, Botao, Cartao, Divisor, Esqueleto, Tela, Texto, Vazio } from '@/ui';

export default function DetalheDoGanho() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const valor = useValor();
  const { dados, erro, recarregar, id: eu } = useMeuTrabalho();
  const [ocupado, setOcupado] = useState(false);
  const [recado, setRecado] = useState<{ tom: 'certo' | 'erro'; texto: string } | null>(null);
  if (!dados) return <Tela voltar>{erro ? <Aviso tom="erro" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} /> : <Esqueleto altura={260} />}</Tela>;
  const g = dados.ganhos.find((x) => x.id === id);
  if (!g) return <Tela voltar><Vazio titulo="Este valor não está nos seus ganhos" acao={{ titulo: 'Voltar', onPress: () => router.back() }} /></Tela>;
  const espera = porQueEspera(g);
  const ehServico = g.id === g.pedidoId;
  const contestar = async () => {
    setOcupado(true);
    try {
      await parceiros.parceiro.contestar(eu, g.pedidoId, 'Valor do repasse diferente do combinado.');
      setRecado({ tom: 'certo', texto: 'A gestão vai revisar este valor com você.' });
    } catch (e) {
      setRecado({ tom: 'erro', texto: mensagemDe(e) });
    }
    setOcupado(false);
    recarregar();
  };
  return (
    <Tela voltar titulo={valor(g.repasse)} apoio={`${nomeDoGanho[g.estado]}. ${g.numero}`} direita={<OlhoDosValores cor="palcoSuave" />}>
      {recado && <Aviso tom={recado.tom} texto={recado.texto} />}
      {espera && <Aviso tom={g.estado === 'retido' ? 'atencao' : 'info'} texto={`${espera.motivo}. ${espera.proxima}${g.previstaPara ? `, previsto para ${nomeDoDia(g.previstaPara, new Date()).toLowerCase()}` : g.previstaPara === null ? ', ainda sem data' : ''}.`} />}
      <Cartao>
        {ehServico && g.feito && (
          <>
            <LinhaDeValor nome="Cliente paga" valor={valor(g.bruto)} />
            <Divisor />
            {g.tarifa > 0 && <><LinhaDeValor nome="Tarifa do pagamento" valor={valor(g.tarifa)} apoio="Quem paga é a Eco Jato" /><Divisor /></>}
            <LinhaDeValor nome="Comissão Eco Jato" valor={valor(-g.comissao)} />
            <Divisor />
          </>
        )}
        {ehServico && !g.feito && g.comissao > 0 && <><LinhaDeValor nome="Cliente paga" valor={valor(g.bruto)} /><Divisor /><LinhaDeValor nome="Comissão Eco Jato" valor={valor(-g.comissao)} /><Divisor /></>}
        <LinhaDeValor forte nome={g.motivo ?? 'Seu repasse'} valor={valor(g.repasse)} cor="acao" />
      </Cartao>
      {g.custo > 0 && (
        <Cartao>
          <LinhaDeValor nome="Seus custos" valor={valor(-g.custo)} apoio="Estimativa de estrada e produto" />
          <Divisor />
          <LinhaDeValor nome="Sobra para você" valor={valor(g.liquido)} />
        </Cartao>
      )}
      <Texto tipo="apoio" cor="suave">{`${g.bairro}, ${nomeDoDia(g.data, new Date()).toLowerCase()}.`}</Texto>
      {ehServico && (g.feito || g.motivo) && g.estado !== 'retido' && !recado && !doServidor(dados.eu) && <Botao testID="contestar" tipo="texto" titulo="O valor está errado" ocupado={ocupado} onPress={() => void contestar()} />}
    </Tela>
  );
}
