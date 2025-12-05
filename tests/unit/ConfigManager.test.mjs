/**
 * Unit Tests for ConfigManager
 * Tests: load(), get(), getChain(), getStrategy(), getToken()
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ConfigManager } from '../../src/core/ConfigManager.mjs';

describe('ConfigManager', () => {
    let configManager;

    beforeEach(() => {
        // Reset singleton for each test
        ConfigManager.instance = null;
        configManager = new ConfigManager();
    });

    afterEach(() => {
        ConfigManager.instance = null;
    });

    describe('load()', () => {
        it('should load config files without errors', () => {
            expect(() => configManager.load()).not.toThrow();
            expect(configManager.loaded).toBe(true);
        });

        it('should be idempotent (multiple calls return same instance)', () => {
            const first = configManager.load();
            const second = configManager.load();
            expect(first).toBe(second);
        });

        it('should detect testnet mode from config', () => {
            configManager.load();
            // default.json has mode: "testnet"
            expect(configManager.isTestnetMode()).toBe(true);
        });
    });

    describe('get()', () => {
        beforeEach(() => {
            configManager.load();
        });

        it('should get nested config values with dot notation', () => {
            const startCapital = configManager.get('trading.startCapital');
            expect(startCapital).toBe(10000);
        });

        it('should return default value for missing paths', () => {
            const missing = configManager.get('nonexistent.path', 'fallback');
            expect(missing).toBe('fallback');
        });

        it('should return undefined for missing paths without default', () => {
            const missing = configManager.get('nonexistent.path');
            expect(missing).toBeUndefined();
        });

        it('should get deeply nested values', () => {
            const enabled = configManager.get('mev.flashbots.enabled');
            expect(enabled).toBe(true);
        });
    });

    describe('getChain()', () => {
        beforeEach(() => {
            configManager.load();
        });

        it('should return chain config for valid chain', () => {
            const chain = configManager.getChain('arbitrum');
            expect(chain).toBeDefined();
            expect(chain.chainId).toBe(42161);
            expect(chain.name).toBe('Arbitrum One');
        });

        it('should return null for invalid chain', () => {
            const chain = configManager.getChain('invalid-chain');
            expect(chain).toBeNull();
        });

        it('should include token addresses', () => {
            const chain = configManager.getChain('arbitrum');
            expect(chain.tokens.WETH).toBe('0x82aF49447D8a07e3bd95BD0d56f35241523fBab1');
            expect(chain.tokens.USDC).toBe('0xaf88d065e77c8cC2239327C5EDb3A432268e5831');
        });

        it('should include contract addresses', () => {
            const chain = configManager.getChain('arbitrum');
            expect(chain.contracts.uniswapV3Factory).toBe('0x1F98431c8aD98523631AE4a59f267346ea31F984');
        });
    });

    describe('getStrategy()', () => {
        beforeEach(() => {
            configManager.load();
        });

        it('should return defaults for _defaults strategy', () => {
            const defaults = configManager.getStrategy('_defaults');
            expect(defaults.baseWidth).toBe(0.10);
            expect(defaults.minWidth).toBe(0.02);
            expect(defaults.maxWidth).toBe(0.50);
        });

        it('should merge strategy params with defaults', () => {
            const theta = configManager.getStrategy('ThetaGammaOptimized');
            // Should have defaults
            expect(theta.baseWidth).toBe(0.10);
            // Should have strategy-specific params
            expect(theta.optimalThetaGamma).toBe(7000);
        });

        it('should apply runtime overrides', () => {
            const hybrid = configManager.getStrategy('Hybrid', { volatilityMultiplier: 2.5 });
            expect(hybrid.volatilityMultiplier).toBe(2.5);
        });

        it('should return defaults for unknown strategy', () => {
            const unknown = configManager.getStrategy('NonExistentStrategy');
            expect(unknown.baseWidth).toBe(0.10);
        });
    });

    describe('getToken()', () => {
        beforeEach(() => {
            configManager.load();
        });

        it('should return token address for valid token', () => {
            const weth = configManager.getToken('WETH', 'arbitrum');
            expect(weth).toBe('0x82aF49447D8a07e3bd95BD0d56f35241523fBab1');
        });

        it('should return null for invalid token', () => {
            const missing = configManager.getToken('INVALID', 'arbitrum');
            expect(missing).toBeNull();
        });
    });

    describe('getContract()', () => {
        beforeEach(() => {
            configManager.load();
        });

        it('should return contract address', () => {
            const factory = configManager.getContract('uniswapV3Factory', 'arbitrum');
            expect(factory).toBe('0x1F98431c8aD98523631AE4a59f267346ea31F984');
        });
    });

    describe('getPool()', () => {
        beforeEach(() => {
            configManager.load();
        });

        it('should return pool address', () => {
            const pool = configManager.getPool('WETH_USDC_005', 'arbitrum');
            expect(pool).toBe('0xC6962004f452bE9203591991D15f6b388e09E8D0');
        });
    });

    describe('reload()', () => {
        it('should reload config files', () => {
            configManager.load();
            expect(configManager.loaded).toBe(true);

            configManager.reload();
            expect(configManager.loaded).toBe(true);
        });
    });
});
