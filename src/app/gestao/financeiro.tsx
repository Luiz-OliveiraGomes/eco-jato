import { router, type Href } from 'expo-router';
import { View } from 'react-native';
import { nomeDoDia } from '@/dominio/agenda';
import { mensagemDe } from '@/dominio/erro';
import { useConsulta } from '@/estado/consulta';
import { useValor } from '@/estado/dinheiro';
import { nomeDaCobranca } from '@/financeiro/nomes';
import { parceiros } from '@/parceiros/estado/mundo';
import { LinhaDeValor } from '@/recursos/LinhaDeValor';
import { OlhoDosValores } from '@/recursos/OlhoDosValores';
import { Aviso, Cartao, Divisor, Esqueleto, Icone, Pressionavel, Tela, Texto, espaco } from '@/ui';

function Item({ titulo, apoio, valor, onPress, testID }: { titulo: string; apoio: string; valor?: string; onPress?: () => void; testID?: string }) {
  return (
    <Pressionavel testID={testID} disabled={!onPress} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m, paddingVertical: espaco.m }}>
      <View style={{ flex: 1 }}><Texto tipo="forte">{titulo}</Texto><Texto tipo="apoio" cor="suave">{apoio}</Texto></View>
      {valor && <Texto tipo="forte">{valor}</Texto>}
      {onPress && <Icone nome="chevron-right" cor="suave" />}
    </Pressionavel>
  );
}

/** Conta da Eco Jato. O dinheiro de parceiro aparece à parte: só passa por aqui. */
export default function Financeiro() {
  const valor = useValor();
  const { dados: c, erro, carregando, recarregar } = useConsulta(parceiros.gestaoParceiros.contaEcoJato);
  const abrir = (rota: string) => router.push(rota as Href);
  return (
    <Tela
      voltar titulo="Conta Eco Jato" direita={<OlhoDosValores cor="palcoSuave" />} atualizar={{ ocupado: carregando && !!c, onRefresh: recarregar }}
      palco={c && (
        <View style={{ paddingTop: espaco.p }}>
          <Texto cor="palcoSuave">Da empresa, já recebido</Texto>
          <Texto testID="da-empresa" tipo="titulo" cor="sobrePalco" adjustsFontSizeToFit numberOfLines={1} style={{ fontSize: 44, lineHeight: 52 }}>{valor(c.daEmpresa)}</Texto>
        </View>
      )}>
      {!!erro && <Aviso tom="erro" icone="wifi-off" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} />}
      {!c && !erro && <><Esqueleto altura={160} /><Esqueleto altura={200} /></>}
      {c && (
        <>
          <Cartao>
            <LinhaDeValor nome="Serviços da equipe própria" valor={valor(c.proprias.recebido)} apoio={c.proprias.aberto ? `${valor(c.proprias.aberto)} por receber` : undefined} />
            <Divisor />
            <LinhaDeValor nome="Comissão de parceiros" valor={valor(c.comissao.recebido)} apoio={c.comissao.aberto ? `${valor(c.comissao.aberto)} por receber` : undefined} />
            <Divisor />
            <LinhaDeValor nome="Tarifas de pagamento" valor={valor(-c.tarifas)} />
          </Cartao>
          <View style={{ gap: espaco.m }}>
            <View><Texto tipo="secao">Dos parceiros</Texto><Texto tipo="apoio" cor="suave">Não entra na conta da empresa.</Texto></View>
            <Cartao>
              <LinhaDeValor nome="Pago pelos clientes" valor={valor(c.parceiros.recebido)} apoio={c.parceiros.aberto ? `${valor(c.parceiros.aberto)} por receber` : undefined} />
              <Divisor />
              <LinhaDeValor nome="No saldo deles" valor={valor(c.parceiros.disponivel)} />
              {c.parceiros.emResgate > 0 && <><Divisor /><LinhaDeValor nome="Resgates em processamento" valor={valor(c.parceiros.emResgate)} /></>}
              {c.parceiros.enviado > 0 && <><Divisor /><LinhaDeValor nome="Já enviado" valor={valor(c.parceiros.enviado)} /></>}
            </Cartao>
          </View>
          <View>
            <Texto tipo="secao">Para conferir</Texto>
            {!c.divergencias.length && <Texto cor="suave">Nenhuma divergência.</Texto>}
            {c.divergencias.map((x, i) => <View key={x.id}>{i > 0 && <Divisor />}<Item testID={`divergencia-${x.id}`} titulo={x.titulo} apoio={x.apoio} valor={x.centavos ? valor(x.centavos) : undefined} onPress={x.rota ? () => abrir(x.rota!) : undefined} /></View>)}
          </View>
          <View>
            <Texto tipo="secao">A receber</Texto>
            {!c.recebiveis.length && <Texto cor="suave">Nada em aberto.</Texto>}
            {c.recebiveis.map(({ pedido: p, cobranca, parceiro }, i) => (
              <View key={p.id}>
                {i > 0 && <Divisor />}
                <Item
                  titulo={cobranca.estado === 'recebida' ? 'Falta liberar' : nomeDaCobranca[cobranca.estado]}
                  apoio={`${p.numero}, ${parceiro ? 'parceiro' : 'equipe própria'}${cobranca.previstaPara ? `. Previsto: ${nomeDoDia(cobranca.previstaPara, new Date()).toLowerCase()}` : ''}`}
                  valor={valor(cobranca.centavos)} onPress={() => abrir(parceiro ? `/gestao/parceiros/servico/${p.id}` : `/gestao/${p.id}`)}
                />
              </View>
            ))}
          </View>
        </>
      )}
    </Tela>
  );
}
