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
FROM nginx:1.30.8-alpine@sha256:8eb04fe3b385090e9aa02961f77398ad09b6bf33ab07f6669a5bb7acce22c0d3
COPY --from=build /app/out /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY nginx-security-headers.conf /etc/nginx/security-headers.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
