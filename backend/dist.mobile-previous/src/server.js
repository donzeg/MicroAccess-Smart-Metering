"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const app_js_1 = require("./app.js");
const env_js_1 = require("./config/env.js");
const app = (0, app_js_1.buildApp)();
const start = async () => {
    try {
        await app.listen({ port: env_js_1.env.port, host: env_js_1.env.host });
        app.log.info(`MSM backend running on ${env_js_1.env.host}:${env_js_1.env.port}`);
    }
    catch (error) {
        app.log.error(error, 'Failed to start server');
        process.exit(1);
    }
};
void start();
