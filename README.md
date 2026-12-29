# Eco Jato

| Pasta | O que é | Abrir |
|---|---|---|
| `site` | Site do cliente (Next.js) | `npm install`, `npm run dev`, http://localhost:3100 |
| `app` | Aplicativo da equipe, dos parceiros e da gestão (Expo) | `npm install`, `npx expo start` |
| `animacoes` | Peças em 3D e vídeos usados nos dois | `npm install`, `npm run abrir` |

As regras do serviço ficam em `app/src/{dominio,dados,financeiro,parceiros}` e valem para os dois. O site importa de lá: mudou a regra, confira os dois.

**Ainda não há servidor.** Site e aplicativo guardam dados no próprio aparelho e não se falam. Fora do modo de desenvolvimento, o site não deixa entrar nem enviar pedido.

Em desenvolvimento, o código de entrada chega na tela, como uma mensagem de texto. Nas versões publicadas isso não existe: lá o código depende do envio pelo WhatsApp ou por SMS.

Mapa: dados © colaboradores do OpenStreetMap, licença ODbL. O crédito precisa continuar na tela.

## Entrada por código no site publicado

O servidor fica em `site/functions/api/entrada` e sobe junto com o site. Sem a configuração abaixo ele responde que a entrada não está disponível.

1. Criar o banco D1. As tabelas nascem sozinhas no primeiro acesso (`site/servidor/esquema.ts`).
2. No projeto do Cloudflare Pages: ligar o banco com o nome `BANCO` e guardar como segredo `SEGREDO_ENTRADA` (32 letras ou mais, sorteadas), e a chave de quem manda o código: `WHATSAPP_PASSE` e `WHATSAPP_NUMERO` (WhatsApp oficial da Meta), `TEXTBEE_CHAVE` (celular Android próprio) ou `TWILIO_SID`, `TWILIO_TOKEN` e `TWILIO_SERVICO`. Com mais de uma, vale a primeira nesta ordem. O modelo de autenticação da Meta, em português do Brasil e com botão de copiar, se chama `codigo_de_entrada`; outro nome vai em `WHATSAPP_MODELO`.
3. No app, montar com `EXPO_PUBLIC_SERVIDOR=https://endereço-do-site`.

As chaves ficam só na Cloudflare. Limites: 5 códigos por hora por celular, 10 por origem e 200 por dia no total.
Testes: `npm test` em `site/`. No computador, a mensagem aparece no terminal.
