FROM node:24-bookworm-slim AS frontend
WORKDIR /build
COPY hatch-tracker-frontend/package*.json ./
RUN npm ci
COPY hatch-tracker-frontend/ ./
RUN npm run build

FROM eclipse-temurin:21-jdk AS backend
WORKDIR /build
COPY hatch-tracker-backend/ ./
RUN chmod +x mvnw && ./mvnw -B -DskipTests package

FROM eclipse-temurin:21-jre-jammy
RUN apt-get update && apt-get install -y --no-install-recommends nginx curl && rm -rf /var/lib/apt/lists/* && mkdir -p /app /var/cache/nginx /var/log/nginx /run && chown -R 10001:10001 /app /var/cache/nginx /var/log/nginx /run
COPY --from=frontend /build/dist /app/public
COPY --from=backend /build/target/hatch-tracker-backend-0.0.1-SNAPSHOT.jar /app/app.jar
COPY deploy/nginx.conf /app/nginx.conf
COPY deploy/entrypoint.sh /app/entrypoint.sh
RUN chmod +x /app/entrypoint.sh
USER 10001:10001
ENV SPRING_PROFILES_ACTIVE=prod PORT=8080 JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=55 -XX:+ExitOnOutOfMemoryError"
EXPOSE 8080
ENTRYPOINT ["/app/entrypoint.sh"]
