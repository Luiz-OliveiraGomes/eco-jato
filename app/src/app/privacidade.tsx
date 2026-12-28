import { diasDeFoto } from '@/dominio/fotos';
import { Aviso, Cartao, Divisor, Linha, Tela } from '@/ui';

export default function Privacidade() {
  return (
    <Tela voltar titulo="Privacidade">
      <Aviso tom="atencao" texto="Texto provisório. A empresa ainda precisa aprovar a política." />
      <Cartao>
        <Linha icone="cellphone" titulo="Tudo fica neste aparelho" apoio="Nada ainda é enviado pela internet." />
        <Divisor />
        <Linha icone="image-off-outline" titulo={`Fotos somem em ${diasDeFoto} dias`} apoio="Contados da data da visita." />
        <Divisor />
        <Linha icone="map-marker-off-outline" titulo="Sem localização" apoio="O aplicativo não acompanha onde você está." />
      </Cartao>
    </Tela>
  );
}
