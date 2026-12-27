import { diasDeFoto } from '@/dominio/fotos';
import { Aviso, Cartao, Divisor, Linha, Tela } from '@/ui';

export default function Privacidade() {
  return (
    <Tela voltar titulo="Privacidade">
      <Aviso tom="atencao" texto="Texto provisório. A empresa ainda precisa aprovar a política." />
      <Cartao>
        <Linha icone="cellphone" titulo="Tudo fica neste aparelho" apoio="Nesta demonstração nada é enviado para fora." />
        <Divisor />
        <Linha icone="image-off-outline" titulo={`Fotos somem em ${diasDeFoto} dias`} apoio="Contados da data da visita." />
        <Divisor />
        <Linha icone="map-marker-off-outline" titulo="Sem localização" apoio="Usamos só o CEP que você escreve." />
      </Cartao>
    </Tela>
  );
}
