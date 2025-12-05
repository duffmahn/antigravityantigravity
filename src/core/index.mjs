/**
 * Core Module Barrel Export
 * 
 * Usage: import { PortfolioStateManager, config } from '../core/index.mjs';
 */

export { PortfolioStateManager } from './PortfolioStateManager.mjs';
export { config, ConfigManager } from './ConfigManager.mjs';

// Note: Other core modules (rebalance_bot, optimizer, train_parallel) 
// are typically imported directly due to their size and specific usage.
