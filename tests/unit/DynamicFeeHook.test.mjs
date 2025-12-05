/**
 * Unit Tests for DynamicFeeHook
 * Tests: fee calculation, Theta/Gamma ratio, fee changes, statistics
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DynamicFeeHook } from '../../src/hooks/DynamicFeeHook.mjs';

// Mock portfolio helper
function createMockPortfolio(totalValue = 10000) {
    return {
        getTotalValue: vi.fn(() => totalValue),
        tokens: { USDC: 5000, ETH: 1.5 }
    };
}

// Mock context helper
function createMockContext(overrides = {}) {
    return {
        price: 3000,
        indicators: {
            volatility: 0.02,
            whaleData: { volume: 1000000 }
        },
        portfolio: createMockPortfolio(),
        volume: 100000,
        ...overrides
    };
}

describe('DynamicFeeHook', () => {
    let hook;

    beforeEach(() => {
        // Suppress console.log during tests
        vi.spyOn(console, 'log').mockImplementation(() => { });

        hook = new DynamicFeeHook();
    });

    describe('constructor', () => {
        it('should initialize with default values', () => {
            expect(hook.name).toBe('DynamicFeeHook');
            expect(hook.currentFee).toBe(0.0005); // LOW tier
            expect(hook.stats.totalFeeChanges).toBe(0);
        });

        it('should define fee tiers', () => {
            expect(hook.FEE_TIERS.ULTRA_LOW).toBe(0.0001);
            expect(hook.FEE_TIERS.LOW).toBe(0.0005);
            expect(hook.FEE_TIERS.MEDIUM).toBe(0.003);
            expect(hook.FEE_TIERS.HIGH).toBe(0.01);
            expect(hook.FEE_TIERS.EXTREME).toBe(0.03);
        });

        it('should set default cooldown period', () => {
            expect(hook.feeChangeCooldown).toBe(60000); // 1 minute
        });

        it('should accept custom cooldown', () => {
            const customHook = new DynamicFeeHook({ feeChangeCooldown: 30000 });
            expect(customHook.feeChangeCooldown).toBe(30000);
        });
    });

    describe('calculateThetaGammaRatio()', () => {
        it('should calculate theta and gamma correctly', () => {
            const price = 3000;
            const indicators = { volatility: 0.02 };
            const portfolio = createMockPortfolio(10000);
            const volume = 100000;

            const result = hook.calculateThetaGammaRatio(price, indicators, portfolio, volume);

            expect(result.theta).toBeGreaterThan(0);
            expect(result.gamma).toBeGreaterThan(0);
            expect(result.ratio).toBeGreaterThan(0);
            expect(result.volatility).toBe(0.02);
        });

        it('should handle missing volatility', () => {
            const result = hook.calculateThetaGammaRatio(3000, {}, createMockPortfolio(), 100000);

            expect(result.volatility).toBe(0.02); // Default
        });

        it('should use whale volume if no direct volume', () => {
            const indicators = {
                volatility: 0.02,
                whaleData: { volume: 500000 }
            };

            const result = hook.calculateThetaGammaRatio(3000, indicators, createMockPortfolio(), null);

            expect(result.volume).toBe(500000);
        });
    });

    describe('determineOptimalFee()', () => {
        it('should return EXTREME fee for very high volatility', () => {
            const thetaGamma = { ratio: 5, volatility: 0.15 };

            const fee = hook.determineOptimalFee(thetaGamma, {});

            expect(fee).toBe(hook.FEE_TIERS.EXTREME); // 3%
        });

        it('should return HIGH fee for high volatility', () => {
            const thetaGamma = { ratio: 5, volatility: 0.06 };

            const fee = hook.determineOptimalFee(thetaGamma, {});

            expect(fee).toBe(hook.FEE_TIERS.HIGH); // 1%
        });

        it('should return HIGH fee for low ratio (risk > reward)', () => {
            const thetaGamma = { ratio: 0.5, volatility: 0.02 };

            const fee = hook.determineOptimalFee(thetaGamma, {});

            expect(fee).toBe(hook.FEE_TIERS.HIGH);
        });

        it('should return MEDIUM fee for moderate ratio', () => {
            const thetaGamma = { ratio: 2.0, volatility: 0.02 };

            const fee = hook.determineOptimalFee(thetaGamma, {});

            expect(fee).toBe(hook.FEE_TIERS.MEDIUM);
        });

        it('should return ULTRA_LOW fee for high ratio (volume grab)', () => {
            const thetaGamma = { ratio: 15, volatility: 0.02 };

            const fee = hook.determineOptimalFee(thetaGamma, {});

            expect(fee).toBe(hook.FEE_TIERS.ULTRA_LOW);
        });

        it('should return LOW fee for normal conditions', () => {
            const thetaGamma = { ratio: 5, volatility: 0.02 };

            const fee = hook.determineOptimalFee(thetaGamma, {});

            expect(fee).toBe(hook.FEE_TIERS.LOW);
        });
    });

    describe('shouldChangeFee()', () => {
        it('should return false if fee unchanged', () => {
            const result = hook.shouldChangeFee(hook.currentFee);

            expect(result).toBe(false);
        });

        it('should return false during cooldown period', () => {
            hook.lastFeeChange = Date.now(); // Just changed

            const result = hook.shouldChangeFee(hook.FEE_TIERS.HIGH);

            expect(result).toBe(false);
        });

        it('should return true after cooldown for significant change', () => {
            hook.lastFeeChange = Date.now() - 120000; // 2 minutes ago
            hook.currentFee = hook.FEE_TIERS.LOW;

            const result = hook.shouldChangeFee(hook.FEE_TIERS.HIGH);

            expect(result).toBe(true);
        });

        it('should return false for small fee changes', () => {
            hook.lastFeeChange = Date.now() - 120000;
            hook.currentFee = 0.001;

            // Less than 10% change
            const result = hook.shouldChangeFee(0.00105);

            expect(result).toBe(false);
        });
    });

    describe('changeFee()', () => {
        it('should update current fee', () => {
            const thetaGamma = { ratio: 5, volatility: 0.02 };

            hook.changeFee(hook.FEE_TIERS.HIGH, thetaGamma);

            expect(hook.currentFee).toBe(hook.FEE_TIERS.HIGH);
        });

        it('should increment fee change counter', () => {
            const thetaGamma = { ratio: 5, volatility: 0.02 };

            hook.changeFee(hook.FEE_TIERS.HIGH, thetaGamma);

            expect(hook.stats.totalFeeChanges).toBe(1);
        });

        it('should record change in history', () => {
            const thetaGamma = { ratio: 5, volatility: 0.02 };

            hook.changeFee(hook.FEE_TIERS.HIGH, thetaGamma);

            expect(hook.stats.feeHistory.length).toBe(1);
            expect(hook.stats.feeHistory[0].newFee).toBe(hook.FEE_TIERS.HIGH);
        });

        it('should update last change timestamp', () => {
            const before = Date.now();
            const thetaGamma = { ratio: 5, volatility: 0.02 };

            hook.changeFee(hook.FEE_TIERS.HIGH, thetaGamma);

            expect(hook.lastFeeChange).toBeGreaterThanOrEqual(before);
        });
    });

    describe('afterSwap()', () => {
        it('should update fees based on market conditions', async () => {
            hook.lastFeeChange = Date.now() - 120000; // Allow fee change

            const context = createMockContext({
                indicators: { volatility: 0.15 } // High volatility
            });

            await hook.afterSwap(context);

            // Should have changed to EXTREME due to high volatility
            expect(hook.currentFee).toBe(hook.FEE_TIERS.EXTREME);
        });

        it('should track fees collected', async () => {
            const context = createMockContext({ volume: 50000 });

            await hook.afterSwap(context);

            expect(hook.stats.totalFeesCollected).toBeGreaterThan(0);
        });
    });

    describe('beforeSwap()', () => {
        it('should set current fee in context', async () => {
            const context = createMockContext();

            await hook.beforeSwap(context);

            expect(context.currentFee).toBe(hook.currentFee);
        });

        it('should increase fee if MEV attack detected', async () => {
            const context = createMockContext({ mevRiskLevel: 85 });

            await hook.beforeSwap(context);

            expect(context.currentFee).toBe(hook.FEE_TIERS.HIGH);
        });
    });

    describe('getCurrentFee()', () => {
        it('should return current fee', () => {
            hook.currentFee = hook.FEE_TIERS.MEDIUM;

            expect(hook.getCurrentFee()).toBe(hook.FEE_TIERS.MEDIUM);
        });
    });

    describe('getStats()', () => {
        it('should return formatted statistics', () => {
            const stats = hook.getStats();

            expect(stats.currentFee).toBe(hook.currentFee);
            expect(stats.currentFeePct).toContain('%');
            expect(stats.avgFeePct).toContain('%');
        });

        it('should calculate average fee from history', () => {
            hook.stats.feeHistory = [
                { newFee: 0.001 },
                { newFee: 0.002 },
                { newFee: 0.003 }
            ];

            const stats = hook.getStats();

            expect(stats.avgFee).toBe(0.002);
        });
    });

    describe('logSummary()', () => {
        it('should log summary without errors', () => {
            expect(() => hook.logSummary()).not.toThrow();
        });

        it('should log recent fee changes', () => {
            hook.stats.feeHistory = [
                { oldFee: 0.0005, newFee: 0.003, ratio: 2.0 }
            ];

            expect(() => hook.logSummary()).not.toThrow();
        });
    });
});
