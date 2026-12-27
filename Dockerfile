# Imagem do Rende (W6, D-15 e D-16): o Nginx entrega o app, repassa `/api/auth` para o login (`RENDE_AUTH_URL`) e o resto
# de `/api` e `/health` para a API (`RENDE_API_URL`).
#
# Antes do `docker build`, rode `npm run numbers`: os números da Sobre o projeto saem dos `docs/` dos dois repositórios, e
# os da API não entram no contexto.

# Debian (glibc), como o runner do CI. A versão do Node é a do `.nvmrc` (`scripts/dockerfile.test.mjs` confere).
FROM node:26.13.1-trixie-slim@sha256:abe7e5a82b61a8ef67b315b85497c9e65173387ccf2f4a029248184b8e020be5 AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY angular.json tsconfig*.json ./
COPY public/ public/
COPY src/ src/

RUN test -f src/app/features/sobre/data/project-numbers.json \
  || { echo 'Falta src/app/features/sobre/data/project-numbers.json: rode `npm run numbers` antes do docker build.' >&2; exit 1; }
# `ng build`, e não `npm run build`: o `prebuild` geraria os números de novo e pediria os `docs/` da API.
RUN npx ng build

FROM nginx:1.30.9-alpine@sha256:83cc137be6094da4a311e2882a048eb15d463ff06250f4c05dd611d27468bdce AS final

# O entrypoint oficial troca as variáveis do template antes de subir o Nginx. A saída vai para `/tmp`, porque o usuário
# `nginx` não grava em `/etc/nginx`; o filtro limita a troca às quatro variáveis usadas, para os `$uri` ficarem como estão.
# `RENDE_API_URL` e `RENDE_AUTH_URL` vão sem barra final, que faria o Nginx trocar o caminho do pedido.
# `RENDE_ALLOWED_HOSTS` são os nomes aceitos no `Host`, separados por espaço; vazia, o contêiner não sobe.
ENV RENDE_API_URL=http://api:8080 \
    RENDE_AUTH_URL=http://auth:8080 \
    RENDE_ALLOWED_HOSTS='localhost 127.0.0.1 [::1]' \
    NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 \
    NGINX_ENVSUBST_FILTER='^(RENDE_API_URL|RENDE_AUTH_URL|RENDE_ALLOWED_HOSTS|NGINX_LOCAL_RESOLVERS)$' \
    NGINX_ENVSUBST_OUTPUT_DIR=/tmp

RUN rm -rf /etc/nginx/conf.d/default.conf /usr/share/nginx/html/*
COPY nginx/nginx.conf /etc/nginx/nginx.conf
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/renda-fixa-web/browser /usr/share/nginx/html

# Sem root, como a imagem da API: porta acima de 1024, com o pid e os temporários em `/tmp`.
USER nginx
EXPOSE 8080
