/**
 * Unit Tests for MEVProtectionHook
 * Tests: MEV detection, Flashbots routing, logging, statistics
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';

// Mock FlashbotsProtectClient before importing hook
vi.mock('../../src/security/FlashbotsProtectClient.mjs', () => ({
    FlashbotsProtectClient: class MockFlashbotsClient {
        constructor(config = {}) {
            this.enabled = config.enabled !== false;
        }
        shouldUseFlashbots(txValue, riskLevel) {
            return txValue > 5000 || riskLevel > 50;
        }
    }
}));

// Mock MEVProtector
vi.mock('../../src/security/MEVProtector.mjs', () => ({
    MEVProtector: class MockMEVProtector {
        getMEVRiskLevel() { return 30; }
        getProtectionRecommendation() {
            return { shouldProceed: true, reason: 'OK' };
        }
    }
}));

import { MEVProtectionHook } from '../../src/hooks/MEVProtectionHook.mjs';

// Helper to create mock portfolio
function createMockPortfolio(totalValue = 10000) {
    return {
        getTotalValue: vi.fn(() => totalValue),
        tokens: { USDC: 5000, ETH: 1.5 },
        performance: { feesCollected: 0 }
    };
}

// Helper to create mock context
function createMockContext(overrides = {}) {
    return {
        price: 3000,
        portfolio: createMockPortfolio(),
        indicators: {
            volatility: 0.02,
            gasPrice: 20,
            slippage: 0.005
        },
        ...overrides
    };
}

describe('MEVProtectionHook', () => {
    let hook;
    let tempLogDir;
    let originalCwd;

    beforeEach(() => {
        // Suppress console.log during tests
        vi.spyOn(console, 'log').mockImplementation(() => { });
        vi.spyOn(console, 'warn').mockImplementation(() => { });
        vi.spyOn(console, 'error').mockImplementation(() => { });

        // Use temp directory for logs
        tempLogDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mev-test-'));
        originalCwd = process.cwd;
        process.cwd = () => tempLogDir;

        // Create logs directory
        fs.mkdirSync(path.join(tempLogDir, 'logs'), { recursive: true });

        hook = new MEVProtectionHook();
    });

    afterEach(() => {
        process.cwd = originalCwd;
        // Cleanup temp directory
        fs.rmSync(tempLogDir, { recursive: true, force: true });
    });

    describe('constructor', () => {
        it('should initialize with default values', () => {
            expect(hook.name).toBe('MEVProtectionHook');
            expect(hook.stats.totalSwaps).toBe(0);
            expect(hook.stats.protectedSwaps).toBe(0);
            expect(hook.stats.blockedAttacks).toBe(0);
        });

        it('should set up log file path', () => {
            expect(hook.logFile).toContain('mev_protection.log');
        });

        it('should initialize Flashbots client', () => {
            expect(hook.flashbotsClient).toBeDefined();
        });
    });

    describe('beforeSwap()', () => {
        it('should increment totalSwaps counter', async () => {
            const context = createMockContext();

            await hook.beforeSwap(context);

            expect(hook.stats.totalSwaps).toBe(1);
        });

        it('should NOT use Flashbots for small, low-risk transactions', async () => {
            const context = createMockContext({
                portfolio: createMockPortfolio(1000) // Small portfolio = low txValue
            });

            await hook.beforeSwap(context);

            expect(context.useFlashbots).toBeUndefined();
            expect(hook.stats.flashbotsSubmissions).toBe(0);
        });

        it('should use Flashbots for large transactions', async () => {
            const context = createMockContext({
                portfolio: createMockPortfolio(100000) // Large portfolio = high txValue
            });

            await hook.beforeSwap(context);

            expect(context.useFlashbots).toBe(true);
            expect(hook.stats.flashbotsSubmissions).toBe(1);
            expect(hook.stats.protectedSwaps).toBe(1);
        });

        it('should attach flashbots metadata when routing', async () => {
            const context = createMockContext({
                portfolio: createMockPortfolio(100000)
            });

            await hook.beforeSwap(context);

            expect(context.flashbotsMetadata).toBeDefined();
            expect(context.flashbotsMetadata.value).toBeGreaterThan(0);
        });

        it('should log MEV event', async () => {
            const context = createMockContext();

            await hook.beforeSwap(context);

            // Check log file was written
            const logContent = fs.readFileSync(hook.logFile, 'utf8');
            expect(logContent).toContain('BEFORE_SWAP');
        });
    });

    describe('logMEVEvent()', () => {
        it('should write valid JSON to log file', () => {
            const event = {
                event: 'TEST_EVENT',
                price: 3000,
                action: 'PROCEED'
            };

            hook.logMEVEvent(event);

            const logContent = fs.readFileSync(hook.logFile, 'utf8').trim();
            const parsed = JSON.parse(logContent);

            expect(parsed.event).toBe('TEST_EVENT');
            expect(parsed.timestamp).toBeDefined();
        });

        it('should append multiple events as JSON Lines', () => {
            hook.logMEVEvent({ event: 'EVENT_1' });
            hook.logMEVEvent({ event: 'EVENT_2' });
            hook.logMEVEvent({ event: 'EVENT_3' });

            const logContent = fs.readFileSync(hook.logFile, 'utf8');
            const lines = logContent.trim().split('\n');

            expect(lines.length).toBe(3);
            expect(JSON.parse(lines[0]).event).toBe('EVENT_1');
            expect(JSON.parse(lines[2]).event).toBe('EVENT_3');
        });

        it('should include timestamp in each event', () => {
            hook.logMEVEvent({ event: 'TIMESTAMP_TEST' });

            const logContent = fs.readFileSync(hook.logFile, 'utf8').trim();
            const parsed = JSON.parse(logContent);

            expect(parsed.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
        });

        it('should preserve all event fields', () => {
            const event = {
                event: 'COMPLEX_EVENT',
                price: 3500,
                txValue: 10000,
                riskLevel: 45,
                gasPrice: 25,
                slippage: 0.008,
                action: 'FLASHBOTS_ROUTE'
            };

            hook.logMEVEvent(event);

            const logContent = fs.readFileSync(hook.logFile, 'utf8').trim();
            const parsed = JSON.parse(logContent);

            expect(parsed.price).toBe(3500);
            expect(parsed.txValue).toBe(10000);
            expect(parsed.action).toBe('FLASHBOTS_ROUTE');
        });
    });

    describe('getStats()', () => {
        it('should return current statistics', () => {
            const stats = hook.getStats();

            expect(stats.totalSwaps).toBe(0);
            expect(stats.protectedSwaps).toBe(0);
            expect(stats.flashbotsSubmissions).toBe(0);
            expect(stats.protectionRate).toBe('N/A');
        });

        it('should calculate protection rate', async () => {
            // Execute some swaps
            await hook.beforeSwap(createMockContext({ portfolio: createMockPortfolio(100000) })); // Protected
            await hook.beforeSwap(createMockContext({ portfolio: createMockPortfolio(1000) })); // Not protected

            const stats = hook.getStats();

            expect(stats.totalSwaps).toBe(2);
            expect(stats.protectedSwaps).toBe(1);
            expect(stats.protectionRate).toBe('50.00%');
        });
    });

    describe('afterSwap()', () => {
        it('should capture MEV opportunity if present', async () => {
            const context = createMockContext();
            context.mevOpportunity = {
                type: 'ARBITRAGE',
                profit: 50
            };

            await hook.afterSwap(context);

            expect(hook.stats.capturedMEV).toBe(1);
            expect(hook.stats.mevProfit).toBe(50);
        });

        it('should credit portfolio with MEV profit', async () => {
            const portfolio = createMockPortfolio();
            const context = createMockContext({ portfolio });
            context.mevOpportunity = {
                type: 'ARBITRAGE',
                profit: 100
            };

            await hook.afterSwap(context);

            expect(portfolio.tokens.USDC).toBe(5100); // 5000 + 100
        });
    });

    describe('logSummary()', () => {
        it('should log summary without errors', () => {
            expect(() => hook.logSummary()).not.toThrow();
        });
    });
});
