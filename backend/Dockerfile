FROM node:22-alpine
WORKDIR /app/et-backend
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
CMD ["npm", "start"]
