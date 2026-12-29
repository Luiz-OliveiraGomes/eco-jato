import { diasDeFoto } from '@/dominio/fotos';
import { Aviso, Cartao, Divisor, Linha, Tela } from '@/ui';

export default function Privacidade() {
  return (
    <Tela voltar titulo="Privacidade">
      <Aviso tom="atencao" texto="Texto provisório. A empresa ainda precisa aprovar a política." />
      <Cartao>
        <Linha icone="cellphone" titulo="Rascunhos ficam neste aparelho" apoio="Pedidos, visitas e cadastro de parceiro vão para o servidor da Eco Jato quando você envia." />
        <Divisor />
        <Linha icone="card-account-details-outline" titulo="Documento e selfie de quem quer ser parceiro" apoio="Só os donos veem, para conferir quem é a pessoa. As fotos são apagadas depois da resposta. Se o cadastro não for aprovado, o CPF também." />
        <Divisor />
        <Linha icone="cash-fast" titulo="Chave Pix do parceiro" apoio="Fica no servidor da Eco Jato, só para pagar você. Sai junto quando a conta é excluída." />
        <Divisor />
        <Linha icone="image-off-outline" titulo={`Fotos somem em ${diasDeFoto} dias`} apoio="Contados da data da visita." />
        <Divisor />
        <Linha icone="map-marker-off-outline" titulo="Sem localização" apoio="O aplicativo não acompanha onde você está." />
      </Cartao>
    </Tela>
  );
}
