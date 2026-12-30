"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PendingCreditRetryWorker = void 0;
const node_crypto_1 = require("node:crypto");
class PendingCreditRetryWorker {
    options;
    timer = null;
    running = false;
    consecutiveFailures = 0;
    currentDelayMs;
    constructor(options) {
        this.options = options;
        this.currentDelayMs = options.intervalMs;
    }
    start() {
        if (!this.options.enabled) {
            this.options.logger.info({ enabled: false }, 'Pending credit retry worker is disabled.');
            return;
        }
        if (this.running) {
            return;
        }
        this.running = true;
        this.consecutiveFailures = 0;
        this.currentDelayMs = this.options.intervalMs;
        this.options.logger.info({
            intervalMs: this.options.intervalMs,
            batchLimit: this.options.batchLimit,
            maxConsecutiveFailures: this.options.maxConsecutiveFailures,
            backoffMultiplier: this.options.backoffMultiplier,
            maxIntervalMs: this.options.maxIntervalMs
        }, 'Pending credit retry worker started.');
        this.schedule(this.currentDelayMs);
    }
    stop() {
        this.running = false;
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }
        this.options.logger.info({}, 'Pending credit retry worker stopped.');
    }
    isRunning() {
        return this.running;
    }
    schedule(delayMs) {
        if (!this.running) {
            return;
        }
        this.timer = setTimeout(() => {
            void this.tick();
        }, delayMs);
    }
    async tick() {
        if (!this.running) {
            return;
        }
        const correlationId = `retry-worker-${(0, node_crypto_1.randomUUID)()}`;
        try {
            const result = await this.options.purchaseService.retryPendingCredits(this.options.batchLimit, correlationId);
            this.consecutiveFailures = 0;
            this.currentDelayMs = this.options.intervalMs;
            this.options.logger.info({
                correlationId,
                attempted: result.attempted,
                credited: result.credited,
                failed: result.failed,
                failureReasons: result.failureReasons,
                nextRunInMs: this.currentDelayMs
            }, 'Pending credit retry cycle completed.');
        }
        catch (error) {
            this.consecutiveFailures += 1;
            const computedDelay = Math.round(this.options.intervalMs * Math.pow(this.options.backoffMultiplier, this.consecutiveFailures));
            this.currentDelayMs = Math.min(this.options.maxIntervalMs, computedDelay);
            const payload = {
                correlationId,
                consecutiveFailures: this.consecutiveFailures,
                maxConsecutiveFailures: this.options.maxConsecutiveFailures,
                nextRunInMs: this.currentDelayMs,
                error: error instanceof Error ? error.message : 'unknown_error'
            };
            if (this.consecutiveFailures >= this.options.maxConsecutiveFailures) {
                this.options.logger.error(payload, 'Retry worker reached failure threshold and switched to max backoff cadence.');
            }
            else {
                this.options.logger.warn(payload, 'Pending credit retry cycle failed; applying backoff.');
            }
        }
        this.schedule(this.currentDelayMs);
    }
}
exports.PendingCreditRetryWorker = PendingCreditRetryWorker;
