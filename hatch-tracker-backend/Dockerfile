
# ==========================================
# HATCH TRACKER - RENDER BACKEND
# ==========================================

# Stage 1: Build Spring Boot application
FROM eclipse-temurin:21-jdk AS build

WORKDIR /build

COPY .mvn/ .mvn/
COPY mvnw pom.xml ./

RUN chmod +x mvnw

RUN ./mvnw -B -DskipTests dependency:go-offline

COPY src/ src/

RUN ./mvnw -B -DskipTests clean package


# Stage 2: Lightweight Java runtime
FROM eclipse-temurin:21-jre-jammy

WORKDIR /app

COPY --from=build --chown=10001:10001 \
    /build/target/hatch-tracker-backend-0.0.1-SNAPSHOT.jar \
    /app/app.jar

USER 10001:10001

ENV SPRING_PROFILES_ACTIVE=prod
ENV SERVER_ADDRESS=0.0.0.0
ENV PORT=10000

ENV JAVA_TOOL_OPTIONS="-Xms64m -Xmx192m -XX:MaxMetaspaceSize=160m -XX:ReservedCodeCacheSize=32m -XX:+UseSerialGC -XX:ActiveProcessorCount=1 -Xss512k -XX:+ExitOnOutOfMemoryError"

EXPOSE 10000

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
