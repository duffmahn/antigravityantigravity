/**
 * Unit Tests for Strategy Base Class
 * Tests: constructor config inheritance, getRangeTicks() math
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Strategy } from '../../src/strategies/Strategy.mjs';
import { ConfigManager } from '../../src/core/ConfigManager.mjs';

describe('Strategy Base Class', () => {
    beforeEach(() => {
        // Reset ConfigManager singleton
        ConfigManager.instance = null;
    });

    afterEach(() => {
        ConfigManager.instance = null;
    });

    describe('constructor', () => {
        it('should load defaults from ConfigManager', () => {
            const strategy = new Strategy();

            // Should have ConfigManager defaults
            expect(strategy.baseWidth).toBe(0.10);
            expect(strategy.minWidth).toBe(0.02);
            expect(strategy.maxWidth).toBe(0.50);
            expect(strategy.tickSpacing).toBe(60);
        });

        it('should allow runtime config overrides', () => {
            const strategy = new Strategy({ baseWidth: 0.15, customParam: true });

            expect(strategy.baseWidth).toBe(0.15);
            expect(strategy.config.customParam).toBe(true);
        });

        it('should merge runtime config with defaults', () => {
            const strategy = new Strategy({ volatilityMultiplier: 2.0 });

            // Default preserved
            expect(strategy.baseWidth).toBe(0.10);
            // Override applied
            expect(strategy.config.volatilityMultiplier).toBe(2.0);
        });
    });

    describe('getRangeTicks()', () => {
        let strategy;

        beforeEach(() => {
            strategy = new Strategy();
        });

        it('should calculate tick range for given price and width', () => {
            const price = 3000; // ETH/USDC
            const width = 0.10; // 10%

            const range = strategy.getRangeTicks(price, width);

            expect(range).toHaveProperty('tickLower');
            expect(range).toHaveProperty('tickUpper');
            expect(range.tickLower).toBeLessThan(range.tickUpper);
        });

        it('should align ticks to tick spacing', () => {
            const price = 3000;
            const width = 0.10;
            const tickSpacing = 60;

            const range = strategy.getRangeTicks(price, width, tickSpacing);

            // Ticks should be divisible by spacing
            expect(range.tickLower % tickSpacing).toBe(0);
            expect(range.tickUpper % tickSpacing).toBe(0);
        });

        it('should produce wider range for larger width', () => {
            const price = 3000;

            const narrow = strategy.getRangeTicks(price, 0.05);
            const wide = strategy.getRangeTicks(price, 0.20);

            const narrowSpan = narrow.tickUpper - narrow.tickLower;
            const wideSpan = wide.tickUpper - wide.tickLower;

            expect(wideSpan).toBeGreaterThan(narrowSpan);
        });

        it('should center range around current price', () => {
            const price = 3000;
            const width = 0.10;

            const range = strategy.getRangeTicks(price, width);

            // Calculate prices from ticks
            const lowerPrice = Math.pow(1.0001, range.tickLower);
            const upperPrice = Math.pow(1.0001, range.tickUpper);

            // Current price should be between lower and upper
            expect(lowerPrice).toBeLessThan(price);
            expect(upperPrice).toBeGreaterThan(price);
        });

        it('should use default tickSpacing from config', () => {
            const price = 3000;
            const width = 0.10;

            // Call without explicit tickSpacing
            const range = strategy.getRangeTicks(price, width);

            // Should use config default (60)
            expect(range.tickLower % 60).toBe(0);
            expect(range.tickUpper % 60).toBe(0);
        });
    });

    describe('analyze()', () => {
        it('should throw error when not implemented', async () => {
            const strategy = new Strategy();

            await expect(strategy.analyze(3000, {}, {}))
                .rejects.toThrow("Method 'analyze' must be implemented.");
        });
    });
});
