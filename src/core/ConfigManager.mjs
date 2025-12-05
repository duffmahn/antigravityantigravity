/**
 * Centralized Configuration Manager for Antigravity
 * 
 * Provides layered config with environment and chain overrides:
 * 1. Runtime overrides (passed to functions)
 * 2. Environment variables (process.env)
 * 3. config/local.json (gitignored, dev-only)
 * 4. config/testnet.json OR config/mainnet.json
 * 5. config/default.json (base defaults)
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import ConfigValidator from '../utils/ConfigValidator.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

class ConfigManager {
    static instance = null;

    constructor() {
        if (ConfigManager.instance) {
            return ConfigManager.instance;
        }

        this.configDir = path.join(__dirname, '../../config');
        this.cache = {};
        this.loaded = false;
        this.validator = new ConfigValidator();

        ConfigManager.instance = this;
    }

    /**
     * Load all config files and merge with environment overrides
     */
    load() {
        if (this.loaded) return this;

        // 1. Load base configs
        this.default = this._loadFile('default.json') || {};
        this.chains = this._loadFile('chains.json') || {};
        this.strategies = this._loadFile('strategies.json') || {};

        // 2. Validate configs (optional - won't block if validation fails)
        if (process.env.VALIDATE_CONFIG !== 'false') {
            this._validateConfigs();
        }

        // 3. Determine environment
        const env = process.env.NODE_ENV || 'development';
        const isTestnet = process.env.TESTNET === 'true' ||
            process.env.CHAIN?.includes('sepolia') ||
            this.default?.app?.mode === 'testnet';

        // 4. Load environment-specific overrides
        const envConfig = isTestnet
            ? this._loadFile('testnet.json')
            : this._loadFile('mainnet.json');

        // 5. Load local overrides (gitignored)
        const localConfig = this._loadFile('local.json');

        // 6. Merge all configs
        this.config = this._deepMerge(
            this.default,
            envConfig || {},
            localConfig || {}
        );

        this.loaded = true;
        this.isTestnet = isTestnet;
        console.log(`✅ Config loaded (${isTestnet ? 'testnet' : 'mainnet'} mode)`);
        return this;
    }

    _validateConfigs() {
        const configs = [
            { name: 'default', data: this.default },
            { name: 'chains', data: this.chains },
            { name: 'strategies', data: this.strategies }
        ];

        for (const { name, data } of configs) {
            if (Object.keys(data).length === 0) continue;

            if (!this.validator.validate(data, name)) {
                console.warn(`⚠️  Config validation warnings for ${name}.json:`);
                for (const error of this.validator.getErrors()) {
                    console.warn(`   - ${error}`);
                }
            }
        }
    }

    /**
     * Get a config value by dot-notation path
     * @param {string} keyPath - e.g., "trading.startCapital", "mev.flashbots.enabled"
     * @param {any} defaultValue - Fallback if path not found
     */
    get(keyPath, defaultValue = undefined) {
        if (!this.loaded) this.load();

        const keys = keyPath.split('.');
        let value = this.config;

        for (const key of keys) {
            if (value === undefined || value === null) {
                return defaultValue;
            }
            value = value[key];
        }

        return value !== undefined ? value : defaultValue;
    }

    /**
     * Get chain-specific configuration
     * @param {string} chainId - Chain identifier (e.g., "arbitrum", "base", "arbitrum-sepolia")
     */
    getChain(chainId = null) {
        if (!this.loaded) this.load();

        // Use provided chainId or fall back to env or default
        const chain = chainId ||
            process.env.CHAIN ||
            this.get('app.defaultChain', 'arbitrum');

        const chainConfig = this.chains[chain];
        if (!chainConfig) {
            console.warn(`⚠️ Chain config not found: ${chain}`);
            return null;
        }

        // Resolve environment variables in RPC URLs
        return this._resolveEnvVars(chainConfig);
    }

    /**
     * Get strategy configuration with inheritance
     * @param {string} strategyName - Strategy name (e.g., "ThetaGammaOptimized")
     * @param {object} overrides - Runtime overrides
     */
    getStrategy(strategyName, overrides = {}) {
        if (!this.loaded) this.load();

        const strategyConfig = this.strategies[strategyName];
        if (!strategyConfig) {
            console.warn(`⚠️ Strategy config not found: ${strategyName}, using defaults`);
            return { ...this.strategies._defaults, ...overrides };
        }

        // Handle inheritance via "extends"
        let base = {};
        if (strategyConfig.extends && this.strategies[strategyConfig.extends]) {
            base = this.strategies[strategyConfig.extends];
        }

        // Merge: defaults → extended → strategy-specific → runtime overrides
        return this._deepMerge(
            this.strategies._defaults || {},
            base,
            strategyConfig.params || {},
            overrides
        );
    }

    /**
     * Get token address for current chain
     * @param {string} symbol - Token symbol (e.g., "WETH", "USDC")
     * @param {string} chainId - Optional chain override
     */
    getToken(symbol, chainId = null) {
        const chain = this.getChain(chainId);
        return chain?.tokens?.[symbol] || null;
    }

    /**
     * Get contract address for current chain
     * @param {string} name - Contract name (e.g., "uniswapV3Factory")
     * @param {string} chainId - Optional chain override
     */
    getContract(name, chainId = null) {
        const chain = this.getChain(chainId);
        return chain?.contracts?.[name] || null;
    }

    /**
     * Get pool address for current chain
     * @param {string} name - Pool name (e.g., "WETH_USDC_005")
     * @param {string} chainId - Optional chain override
     */
    getPool(name, chainId = null) {
        const chain = this.getChain(chainId);
        return chain?.pools?.[name] || null;
    }

    /**
     * Get trading configuration
     */
    getTrading() {
        return this.get('trading', {});
    }

    /**
     * Get risk configuration
     */
    getRisk() {
        return this.get('risk', {});
    }

    /**
     * Get resource limits configuration
     */
    getResources() {
        return this.get('resources', {});
    }

    /**
     * Get MEV/Flashbots configuration
     */
    getMEV() {
        return this.get('mev', {});
    }

    /**
     * Check if running in testnet mode
     */
    isTestnetMode() {
        if (!this.loaded) this.load();
        return this.isTestnet;
    }

    /**
     * Reload configuration (useful for hot-reload scenarios)
     */
    reload() {
        this.loaded = false;
        this.cache = {};
        return this.load();
    }

    // --- Private helpers ---

    _loadFile(filename) {
        const filepath = path.join(this.configDir, filename);
        if (!fs.existsSync(filepath)) {
            return null;
        }
        try {
            const content = fs.readFileSync(filepath, 'utf8');
            return JSON.parse(content);
        } catch (e) {
            console.error(`Error loading ${filename}:`, e.message);
            return null;
        }
    }

    _deepMerge(...objects) {
        const result = {};
        for (const obj of objects) {
            if (!obj) continue;
            for (const key of Object.keys(obj)) {
                if (obj[key] && typeof obj[key] === 'object' && !Array.isArray(obj[key])) {
                    result[key] = this._deepMerge(result[key] || {}, obj[key]);
                } else {
                    result[key] = obj[key];
                }
            }
        }
        return result;
    }

    _resolveEnvVars(obj) {
        if (typeof obj === 'string') {
            // Replace ${VAR_NAME} with process.env.VAR_NAME
            return obj.replace(/\$\{(\w+)\}/g, (_, varName) => {
                return process.env[varName] || `\${${varName}}`;
            });
        }
        if (Array.isArray(obj)) {
            return obj.map(item => this._resolveEnvVars(item));
        }
        if (typeof obj === 'object' && obj !== null) {
            const result = {};
            for (const [key, value] of Object.entries(obj)) {
                result[key] = this._resolveEnvVars(value);
            }
            return result;
        }
        return obj;
    }
}

// Singleton instance
const config = new ConfigManager();

// Named exports for flexibility
export { config, ConfigManager };
export default config;
