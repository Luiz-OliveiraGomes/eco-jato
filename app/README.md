# Eco Jato

Aplicativo da equipe, dos parceiros e da gestão, para Android e iOS. O cliente usa o site, em `../site`.
Feito com Expo 58, React Native e TypeScript.

**Situação: em desenvolvimento.** Os dados são de exemplo e ficam no aparelho. Não há servidor, mensagem nem cobrança.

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

## Entrar

Por celular e código. Em desenvolvimento, o código chega na tela, como uma mensagem de texto. As contas de exemplo estão em `src/dev`. Cada conta cai na sua área: gestão, equipe ou parceiro.

Pessoas, preços, comissão e regras são de exemplo: trocar antes de atender clientes.

Mapa feito com dados © colaboradores do OpenStreetMap, licença ODbL. O crédito precisa continuar no mapa.

## Pastas

| Pasta | O que tem |
|---|---|
| `src/dominio` | Regras do serviço, sem tela. É a parte coberta por testes. |
| `src/dados` | Servidor simulado. Será trocado pelo servidor real, com as mesmas funções. |
| `src/estado` | Conta, fila da equipe sem internet e consultas. |
| `src/ui` | Cores, letras, desenhos e componentes. |
| `src/parceiros` | Área de parceiros: regras, dados, estado e partes de tela. |
| `src/recursos` | Partes usadas por mais de uma tela. |
| `src/app` | Telas. |

## Antes de atender clientes de verdade

- Servidor com acesso separado para cliente, gestão e equipe. Os acessos de hoje **não protegem dados**.
- Preços, bairros, expediente, feriados, garantia e prazo das fotos aprovados pela Eco Jato.
- Símbolo e ícone aprovados. Os atuais são um estudo.
- Teste em iPhone.
