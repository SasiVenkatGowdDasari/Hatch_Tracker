import { readFileSync } from "node:fs";

import { defineConfig } from "vitest/config";

import react from "@vitejs/plugin-react";

import tailwindcss from "@tailwindcss/vite";


const tls = process.env.HATCH_TLS_CERT && process.env.HATCH_TLS_KEY ? {
    cert: readFileSync(process.env.HATCH_TLS_CERT),
    key: readFileSync(process.env.HATCH_TLS_KEY)
} : undefined;

export default defineConfig({
    preview: {
        port: 5173,
        strictPort: true,
        https: tls,
        proxy: { "/api": { target: "http://localhost:8080", changeOrigin: true } }
    },

    plugins: [

        react(),

        tailwindcss()

    ],


    // Development server

    server: {

        port: 5173,

        strictPort: true,

        proxy: {

            "/api": {

                target: "http://localhost:8080",

                changeOrigin: true

            }

        }

    },


    // Automated testing configuration

    test: {

        environment: "jsdom",

        globals: false,

        setupFiles: [
            "./src/test/setup.js"
        ],

        include: [
            "src/**/*.{test,spec}.{js,jsx}"
        ],

        clearMocks: true,

        restoreMocks: true,


        // Code coverage

        coverage: {

            provider: "v8",

            reporter: [
                "text",
                "html",
                "json-summary"
            ],

            reportsDirectory: "./coverage",

            include: [
                "src/**/*.{js,jsx}"
            ],

            exclude: [
                "src/test/**",
                "src/**/*.test.*",
                "src/**/*.spec.*",
                "src/main.jsx"
            ]

        }

    }

});
