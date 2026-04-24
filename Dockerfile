FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --production

COPY . .

EXPOSE 3000
EXPOSE 9000

CMD ["node", "src/server.js"]
