/**
 * Unit Tests for VolatilityMeasurementHook
 * Tests: price tracking, volatility calculation, regime detection, statistics
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { VolatilityMeasurementHook } from '../../src/hooks/VolatilityMeasurementHook.mjs';

// Mock context helper
function createMockContext(overrides = {}) {
    return {
        poolKey: { pool: '0xTestPool' },
        currentPrice: 3000,
        pool: '0xTestPool',
        ...overrides
    };
}

describe('VolatilityMeasurementHook', () => {
    let hook;

    beforeEach(() => {
        // Suppress console.log during tests
        vi.spyOn(console, 'log').mockImplementation(() => { });

        hook = new VolatilityMeasurementHook();
    });

    describe('constructor', () => {
        it('should initialize with default values', () => {
            expect(hook.name).toBe('VolatilityMeasurementHook');
            expect(hook.priceHistory).toBeInstanceOf(Map);
            expect(hook.volHistory).toEqual([]);
            expect(hook.stats.regime).toBe('NORMAL');
        });

        it('should set up volatility windows', () => {
            expect(hook.windows.SHORT).toBe(300);    // 5 min
            expect(hook.windows.MEDIUM).toBe(3600);  // 1 hr
            expect(hook.windows.LONG).toBe(86400);   // 24 hr
        });

        it('should set max history size', () => {
            expect(hook.maxHistorySize).toBe(1000);
        });
    });

    describe('addPrice()', () => {
        it('should add price to history', () => {
            hook.addPrice('0xPool', 3000);

            expect(hook.priceHistory.has('0xPool')).toBe(true);
            expect(hook.priceHistory.get('0xPool').length).toBe(1);
        });

        it('should accumulate multiple prices', () => {
            hook.addPrice('0xPool', 3000);
            hook.addPrice('0xPool', 3010);
            hook.addPrice('0xPool', 3020);

            expect(hook.priceHistory.get('0xPool').length).toBe(3);
        });

        it('should track separate pools independently', () => {
            hook.addPrice('0xPoolA', 3000);
            hook.addPrice('0xPoolB', 2000);

            expect(hook.priceHistory.get('0xPoolA')[0].price).toBe(3000);
            expect(hook.priceHistory.get('0xPoolB')[0].price).toBe(2000);
        });

        it('should include timestamp with each price', () => {
            const before = Date.now();
            hook.addPrice('0xPool', 3000);
            const after = Date.now();

            const entry = hook.priceHistory.get('0xPool')[0];
            expect(entry.timestamp).toBeGreaterThanOrEqual(before);
            expect(entry.timestamp).toBeLessThanOrEqual(after);
        });
    });

    describe('calculateVolatility()', () => {
        it('should return default 2% with insufficient data', () => {
            const vol = hook.calculateVolatility('0xPool', 300);

            expect(vol).toBe(0.02);
        });

        it('should calculate volatility from price history', () => {
            // Add price points with some movement
            hook.addPrice('0xPool', 3000);
            hook.addPrice('0xPool', 3030); // +1%
            hook.addPrice('0xPool', 2970); // -2%
            hook.addPrice('0xPool', 3000); // +1%

            const vol = hook.calculateVolatility('0xPool', 300);

            expect(vol).toBeGreaterThan(0);
        });

        it('should store volatility in history', () => {
            hook.addPrice('0xPool', 3000);
            hook.addPrice('0xPool', 3030);

            hook.calculateVolatility('0xPool', 300);

            expect(hook.volHistory.length).toBeGreaterThan(0);
        });
    });

    describe('calculateAllVolatilities()', () => {
        it('should return all three timeframes', () => {
            hook.addPrice('0xPool', 3000);
            hook.addPrice('0xPool', 3010);

            const vols = hook.calculateAllVolatilities('0xPool');

            expect(vols).toHaveProperty('short');
            expect(vols).toHaveProperty('medium');
            expect(vols).toHaveProperty('long');
        });
    });

    describe('determineRegime()', () => {
        it('should return LOW for vol < 10%', () => {
            expect(hook.determineRegime(0.05)).toBe('LOW');
            expect(hook.determineRegime(0.09)).toBe('LOW');
        });

        it('should return NORMAL for vol 10-30%', () => {
            expect(hook.determineRegime(0.10)).toBe('NORMAL');
            expect(hook.determineRegime(0.20)).toBe('NORMAL');
            expect(hook.determineRegime(0.29)).toBe('NORMAL');
        });

        it('should return HIGH for vol 30-60%', () => {
            expect(hook.determineRegime(0.30)).toBe('HIGH');
            expect(hook.determineRegime(0.45)).toBe('HIGH');
            expect(hook.determineRegime(0.59)).toBe('HIGH');
        });

        it('should return EXTREME for vol >= 60%', () => {
            expect(hook.determineRegime(0.60)).toBe('EXTREME');
            expect(hook.determineRegime(1.00)).toBe('EXTREME');
        });
    });

    describe('getVolatilityPercentile()', () => {
        it('should return 50 with no history', () => {
            const percentile = hook.getVolatilityPercentile(0.20);

            expect(percentile).toBe(50);
        });

        it('should calculate percentile correctly', () => {
            // Add some volatility history
            hook.volHistory = [0.10, 0.20, 0.30, 0.40, 0.50];

            const percentile = hook.getVolatilityPercentile(0.25);

            expect(percentile).toBeGreaterThan(0);
            expect(percentile).toBeLessThan(100);
        });

        it('should return 100 for highest volatility', () => {
            hook.volHistory = [0.10, 0.20, 0.30];

            const percentile = hook.getVolatilityPercentile(0.50);

            expect(percentile).toBe(100);
        });
    });

    describe('afterSwap()', () => {
        it('should record price and update context', async () => {
            const context = createMockContext({ currentPrice: 3000 });

            await hook.afterSwap(context);

            expect(context.volatility).toBeDefined();
            expect(context.volatility.regime).toBeDefined();
        });

        it('should increment measurement counter', async () => {
            const context = createMockContext();

            await hook.afterSwap(context);

            expect(hook.stats.totalMeasurements).toBe(1);
        });

        it('should skip if no pool or price', async () => {
            const context = { poolKey: null, currentPrice: null };

            await hook.afterSwap(context);

            expect(hook.stats.totalMeasurements).toBe(0);
        });
    });

    describe('beforeSwap()', () => {
        it('should provide volatility estimate in context', async () => {
            // First add some price history
            hook.addPrice('0xTestPool', 3000);
            hook.addPrice('0xTestPool', 3010);

            const context = createMockContext();
            await hook.beforeSwap(context);

            expect(context.volatility).toBeDefined();
            expect(context.volatility.short).toBeDefined();
            expect(context.volatility.medium).toBeDefined();
            expect(context.volatility.long).toBeDefined();
        });

        it('should skip if no pool', async () => {
            const context = { poolKey: null };

            await hook.beforeSwap(context);

            expect(context.volatility).toBeUndefined();
        });
    });

    describe('getStats()', () => {
        it('should return formatted statistics', () => {
            const stats = hook.getStats();

            expect(stats.regime).toBe('NORMAL');
            expect(stats.shortTerm).toContain('%');
            expect(stats.mediumTerm).toContain('%');
            expect(stats.longTerm).toContain('%');
        });
    });

    describe('logSummary()', () => {
        it('should log summary without errors', () => {
            expect(() => hook.logSummary()).not.toThrow();
        });
    });
});
