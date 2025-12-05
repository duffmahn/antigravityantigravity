import { Strategy } from './Strategy.mjs';
import config from '../core/ConfigManager.mjs';

export class InventoryManagementStrategy extends Strategy {
    constructor(runtimeConfig = {}) {
        super(runtimeConfig);
        // Load strategy-specific params from ConfigManager
        const strategyConfig = config.getStrategy('InventoryManagement', runtimeConfig);
        this.riskAversion = strategyConfig.riskAversion || 0.5;
        this.targetRatio = strategyConfig.targetRatio || 0.5;
        // baseWidth inherited from base Strategy
    }

    analyze(price, indicators, activePosition, portfolio) {
        // Calculate Inventory Skew
        // Value of ETH in USDC
        const ethValue = portfolio.tokens.ETH * price;
        const usdcValue = portfolio.tokens.USDC;
        const totalValue = ethValue + usdcValue;

        if (totalValue === 0) return { shouldRebalance: false };

        const currentRatio = ethValue / totalValue; // % held in ETH
        const skew = currentRatio - this.targetRatio; // Positive = Too much ETH

        // Avellaneda-Stoikov adjustment
        // Reservation Price r = s - q * gamma * sigma^2 * (T-t)
        // Simplified: Shift = - skew * riskAversion * volatility

        // We use BB bandwidth as a proxy for volatility
        const volatility = indicators.bb ? indicators.bb.bandwidth : 0.05;

        // Calculate Shift
        // If skew > 0 (Too much ETH), shift is negative (Lower prices to sell)
        const shift = -1 * skew * this.riskAversion * volatility;

        // Target Center Price
        const targetPrice = price * (1 + shift);

        // Check if current range is optimal
        const currentLower = Math.pow(1.0001, activePosition.tickLower);
        const currentUpper = Math.pow(1.0001, activePosition.tickUpper);
        const currentCenter = Math.sqrt(currentLower * currentUpper); // Geometric mean

        // Rebalance if center deviates significantly or price is out of range
        const deviation = Math.abs((currentCenter - targetPrice) / targetPrice);
        const isOutOfRange = price < currentLower || price > currentUpper;

        if (isOutOfRange || deviation > 0.02) { // 2% deviation threshold
            const { tickLower, tickUpper } = this.getRangeTicks(targetPrice, this.baseWidth);
            return {
                shouldRebalance: true,
                newRange: { tickLower, tickUpper },
                reason: isOutOfRange ? 'OUT_OF_RANGE' : `INVENTORY_SKEW (Skew: ${(skew * 100).toFixed(1)}%)`,
                meta: { skew, shift, targetPrice }
            };
        }

        return { shouldRebalance: false };
    }
}
