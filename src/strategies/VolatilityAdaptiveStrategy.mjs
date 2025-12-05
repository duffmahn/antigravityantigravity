import { Strategy } from './Strategy.mjs';

export class VolatilityAdaptiveStrategy extends Strategy {
    constructor(config = {}) {
        super(config);
        // Use inherited values from base Strategy (loaded from ConfigManager)
        this.volatilityMultiplier = config.volatilityMultiplier || this.config.volatilityMultiplier;
    }

    async analyze(price, indicators, position) {
        const { bb } = indicators;
        let targetWidth = this.minWidth;
        let regime = 'NEUTRAL';
        let estimatedVolatility = null;

        if (bb) {
            // Theta/Gamma Analysis Implementation
            // Research showed High Theta/Gamma Ratio (Optimal Farming) when Volatility < 0.45
            // Volatility Proxy: BB Bandwidth * sqrt(365) roughly, or just use raw bandwidth

            // 1. Calculate Volatility Proxy (Annualized)
            // Assuming BB Bandwidth is ~ 2 * Volatility * sqrt(Period)
            // For Period=20, sqrt(20) = 4.47. 
            // So Volatility (Daily) ~ Bandwidth / 4.
            // Annualized ~ (Bandwidth / 4) * sqrt(365) ~ Bandwidth * 4.7
            estimatedVolatility = bb.bandwidth * 4.7;

            // 2. Determine Regime based on Theta/Gamma Thresholds (from analysis)
            if (estimatedVolatility < 0.45) {
                regime = 'HIGH_THETA_GAMMA'; // Aggressive Farming
                targetWidth = this.minWidth; // 5%
            } else if (estimatedVolatility > 0.55) {
                regime = 'LOW_THETA_GAMMA'; // Defensive
                targetWidth = this.maxWidth; // 20%
            } else {
                // Linear interpolation for transition zone
                targetWidth = bb.bandwidth * this.volatilityMultiplier;
            }

            // Clamp width
            targetWidth = Math.max(this.minWidth, Math.min(targetWidth, this.maxWidth));
        }

        // Check range
        const lowerPrice = Math.pow(1.0001, position.tickLower);
        const upperPrice = Math.pow(1.0001, position.tickUpper);

        if (price < lowerPrice || price > upperPrice) {
            const newRange = this.getRangeTicks(price, targetWidth);
            return {
                shouldRebalance: true,
                newRange,
                reason: `THETA_GAMMA_OPT | Regime: ${regime} | Vol: ${estimatedVolatility?.toFixed(2)}`,
                meta: { targetWidth, regime }
            };
        }

        return { shouldRebalance: false };
    }
}
