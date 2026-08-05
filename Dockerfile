# Imagem do backend da Premiação Doutor Hérnia.
#
# O app é Node puro (ESM) + Express: sem etapa de build, só instalar as
# dependências de produção e copiar o código. O curl entra porque o healthcheck
# do Swarm (docker-compose.yml) roda de dentro do container — é ele que decide
# se o container novo "pegou" antes de derrubar o antigo.

FROM node:22-alpine

RUN apk add --no-cache curl

WORKDIR /app
ENV NODE_ENV=production

# package*.json em camada própria: enquanto as dependências não mudarem, o
# `npm ci` sai do cache e o build só refaz a cópia do código.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY . .

# O front.html e o docs.html são servidos pelo express.static do server.js,
# então precisam estar na imagem — o .dockerignore só corta o que não é usado.

USER node

EXPOSE 8080
CMD ["node", "server.js"]
