FROM node:22-alpine
WORKDIR /app/et-frontend
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
CMD ["npm", "start", "--", "--host", "0.0.0.0"]
