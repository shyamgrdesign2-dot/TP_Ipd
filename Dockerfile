FROM node:22-alpine AS deps
WORKDIR /app
# GitHub Packages PAT (read:packages) for @dhspl-tatvacare/* — passed from CI as a build-arg:
#   buildArguments: NODE_AUTH_TOKEN=${{ secrets.GH_PACKAGES_TOKEN }}
# Consumed only for the install; appended to .npmrc here and the file is removed after
# so the token never lingers in an image layer.
ARG NODE_AUTH_TOKEN
COPY package*.json .npmrc ./
RUN printf '\n//npm.pkg.github.com/:_authToken=%s\n' "$NODE_AUTH_TOKEN" >> .npmrc \
  && npm ci --legacy-peer-deps \
  && rm -f .npmrc

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
ARG REACT_APP_ENV
ENV REACT_APP_ENV=$REACT_APP_ENV
ENV NODE_ENV=production
ENV NODE_OPTIONS="--max-old-space-size=4096"
ENV DISABLE_ESLINT_PLUGIN=true
ENV GENERATE_SOURCEMAP=false
COPY . .
RUN npm run build

FROM nginx:stable-alpine
COPY nginx.conf /etc/nginx/nginx.conf
COPY --from=build /app/build /usr/share/nginx/html
# Pre-compress text assets so nginx's gzip_static serves them with no
# per-request CPU cost, then validate the nginx config so an unsupported
# directive fails the build instead of crash-looping the container.
RUN set -eux; \
    find /usr/share/nginx/html -type f \
      \( -name '*.js' -o -name '*.css' -o -name '*.html' \
         -o -name '*.json' -o -name '*.svg' -o -name '*.map' \) \
      -size +1k \
    | while read -r f; do gzip -9 -c "$f" > "$f.gz"; done; \
    nginx -t
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
