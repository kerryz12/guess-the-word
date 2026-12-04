# Stage 1: Build frontend
FROM node:24 AS builder
WORKDIR /app

# Copy client files and install dependencies
COPY client/package*.json ./client/
WORKDIR /app/client
RUN npm install

# Build frontend
COPY client/ .
RUN npm run build

# Stage 2: Set up backend and serve built frontend
FROM node:24
WORKDIR /app

# Copy server files and install dependencies
COPY server/package*.json ./server/
WORKDIR /app/server
RUN npm install

COPY --from=builder /app/client/dist /app/client/dist

# Copy server source code and build it
COPY server/ .
RUN npm run build

# Expose the port backend listens on (e.g., 3000)
EXPOSE 3000

# Start the server
CMD ["node", "dist/app.js"]
