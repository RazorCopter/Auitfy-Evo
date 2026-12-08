# Stage 1: Build Next.js static export
FROM node:22-alpine AS build
WORKDIR /app
ARG CACHE_BUST=5.0.0
RUN echo "Cache bust: $CACHE_BUST"
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: Serve static assets + reverse proxy /api/ with Nginx Alpine
FROM nginx:1.28.0-alpine@sha256:30f1c0d78e0ad60901648be663a710bdadf19e4c10ac6782c235200619158284
COPY --from=build /app/out /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY nginx-security-headers.conf /etc/nginx/security-headers.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
