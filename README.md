# Eco Jato

Aplicativo de limpeza de estofados em domicílio, para Android e iOS.
Feito com Expo 58, React Native e TypeScript.

**Situação: em desenvolvimento.** Os dados são de exemplo e ficam no aparelho. Não há servidor, login, mensagem nem cobrança. A única consulta externa é a do CEP (ViaCEP, público e gratuito), que recebe só os oito números para achar rua e bairro.

## Abrir

```powershell
npm install
npx expo start
```

- **Emulador Android:** aperte `a` no terminal.
- **Celular:** instale o Expo Go, entre na mesma rede Wi-Fi e leia o QR Code.

## Conferir

```powershell
npm test
npm run tipos
npm run lint
```

## Trocar de perfil

O ícone do topo leva a cliente, gestão, equipe e parceiro. A mesma tela testa queda da internet, ocupa o horário escolhido, liga preços de exemplo, preenche o contato e recomeça os dados.

## Área de parceiros

Começa desligada. Vive em `src/parceiros`, com banco próprio no aparelho (`ecojato.parceiros.v1`). Desligada, o app segue o caminho de sempre.

Pessoas, preços, comissão e regras são de exemplo: trocar antes de atender clientes.

Mapa feito com dados © colaboradores do OpenStreetMap, licença ODbL. O crédito precisa continuar no mapa.

## Pastas

| Pasta | O que tem |
|---|---|
| `src/dominio` | Regras do serviço, sem tela. É a parte coberta por testes. |
| `src/dados` | Servidor simulado. Será trocado pelo servidor real, com as mesmas funções. |
| `src/estado` | Rascunho, fila da equipe sem internet e consultas. |
| `src/ui` | Cores, letras, desenhos e componentes. |
| `src/parceiros` | Área de parceiros: regras, dados, estado e partes de tela. |
| `src/recursos` | Partes usadas por mais de uma tela. |
| `src/app` | Telas. |
| `assets/animacoes` | Animações prontas, geradas em `../animacoes`. |

## Animações

Desenhadas no Motion Canvas, em `../animacoes`:

```powershell
npm install
npm run abrir
npm run juntar
```

`abrir` mostra o editor (use RENDER). `juntar` grava as versões clara, escura e parada aqui no app. Quem usa movimento reduzido vê a versão parada.

## Antes de atender clientes de verdade

- Servidor com acesso separado para cliente, gestão e equipe. Os acessos de hoje **não protegem dados**.
- Preços, bairros, expediente, feriados, garantia e prazo das fotos aprovados pela Eco Jato.
- Símbolo e ícone aprovados. Os atuais são um estudo.
- Teste em iPhone.
