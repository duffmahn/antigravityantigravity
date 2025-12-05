import { VolatilityAdaptiveStrategy } from './VolatilityAdaptiveStrategy.mjs';

export class HybridStrategy extends VolatilityAdaptiveStrategy {
    constructor(config) {
        super(config);
        this.name = 'HybridStrategy';
    }

    async analyze(price, indicators, position, portfolio) {
        // 1. Calculate Indicators
        const volatility = indicators.volatility || 0.02;
        const volume = indicators.whaleData ? indicators.whaleData.volume : 1000000;
        const positionValue = portfolio.getTotalValue(price);
        const bb = indicators.bb;

        // 2. Theta/Gamma Ratio (for Liquidity Focus)
        // Theta = Volume * Fee (Assume 0.05% base)
        const theta = volume * 0.0005;
        // Gamma = Position * Vol * 0.1 (Proxy)
        const gamma = positionValue * volatility * 0.1;

        let ratio = 1.0;
        if (gamma > 0) ratio = theta / gamma;

        // 3. Determine Target Width (Liquidity Focus)
        // Base Width from BB or default
        let baseWidth = bb ? bb.bandwidth : 0.10;

        // Adjust Width based on Ratio
        // High Ratio (Safe/Profitable) -> Narrower (Concentrate)
        // Low Ratio (Risky/Costly) -> Wider (Defensive)

        let widthMultiplier = 1.0;
        let regime = 'NEUTRAL';

        if (ratio > 5.0) {
            regime = 'HIGH_THETA_GAMMA'; // Greed
            widthMultiplier = 0.8; // 20% Narrower
        } else if (ratio < 1.0) {
            regime = 'LOW_THETA_GAMMA'; // Fear
            widthMultiplier = 1.5; // 50% Wider
        }

        let targetWidth = baseWidth * widthMultiplier;
        // Clamp
        targetWidth = Math.max(0.02, Math.min(targetWidth, 0.40)); // 2% to 40%

        // 4. Determine Fee (Vol-Only Logic - The Winner)
        let suggestedFee = 0.0005; // 0.05%
        if (volatility > 0.05) {
            suggestedFee = 0.01; // 1.00%
        } else if (volatility > 0.02) {
            suggestedFee = 0.003; // 0.30%
        } else {
            suggestedFee = 0.0001; // 0.01% (Aggressive Volume Grab if low vol)
        }

        // 5. Check Rebalance
        // 5. Check Rebalance
        if (!position) {
            return {
                shouldRebalance: true,
                newRange: this.getRangeTicks(price, targetWidth),
                reason: `HYBRID_OPT | Initial Position | Regime: ${regime}`,
                meta: { targetWidth, regime, ratio, volatility, fee: suggestedFee },
                suggestedFee
            };
        }

        const lowerPrice = Math.pow(1.0001, position.tickLower);
        const upperPrice = Math.pow(1.0001, position.tickUpper);

        if (price < lowerPrice || price > upperPrice) {
            const newRange = this.getRangeTicks(price, targetWidth);
            return {
                shouldRebalance: true,
                newRange,
                reason: `HYBRID_OPT | Regime: ${regime} | Ratio: ${ratio.toFixed(2)} | Vol: ${volatility.toFixed(2)}`,
                meta: { targetWidth, regime, ratio, volatility, fee: suggestedFee },
                suggestedFee
            };
        }

        // Even if not rebalancing, update fee suggestion
        return {
            shouldRebalance: false,
            suggestedFee,
            meta: { targetWidth, regime, ratio, volatility, fee: suggestedFee }
        };
    }
    // 6. Directional LP Logic (Arb-Aligned)
    getRangeTicks(price, width, indicators = {}) {
        // Default to neutral
        let centerPrice = price;
        const trend = indicators.trend || 'NEUTRAL'; // UP, DOWN, NEUTRAL

        // Directional Bias:
        // If Trend is UP: We expect price to rise. We want to hold ETH (Asset) as it appreciates.
        // But providing LP means selling ETH as price rises.
        // To "take the right side", we should shift the range UP.
        // This means we start with more ETH (below current price) and sell it higher.
        // Wait, if we shift range UP (Center > Price), we are mostly in Token0 (USDC).
        // If we shift range DOWN (Center < Price), we are mostly in Token1 (ETH).

        // Let's rethink "Arb-Aligned":
        // If price is going UP, we want to be "Long".
        // In Uniswap V3, being "Long" usually means holding the asset (ETH).
        // To hold ETH, our range must be ABOVE the current price? No, BELOW.
        // If Range is [2000, 2500] and Price is 3000, we are 100% USDC.
        // If Range is [3500, 4000] and Price is 3000, we are 100% ETH.

        // So:
        // Bullish (UP) -> Want ETH -> Shift Range UP? No, Shift Range HIGHER than price?
        // No, if Range > Price, we hold ETH.
        // So if Trend UP, we want Center > Price.

        // Bearish (DOWN) -> Want USDC -> Shift Range DOWN?
        // If Range < Price, we hold USDC.
        // So if Trend DOWN, we want Center < Price.

        // Implementation:
        const BIAS_FACTOR = 0.2; // Shift center by 20% of width

        if (trend === 'UP') {
            // Shift Center UP (to hold ETH? Wait.)
            // If Center > Price, we are in ETH.
            // So Shift UP.
            centerPrice = price * (1 + (width * BIAS_FACTOR));
        } else if (trend === 'DOWN') {
            // Shift Center DOWN (to hold USDC)
            centerPrice = price * (1 - (width * BIAS_FACTOR));
        }

        const tickCenter = Math.floor(Math.log(centerPrice) / Math.log(1.0001));
        const tickWidth = Math.floor(Math.log(1 + width) / Math.log(1.0001));

        // Align to spacing (60)
        const spacing = 60;
        let tickLower = tickCenter - (tickWidth / 2);
        let tickUpper = tickCenter + (tickWidth / 2);

        tickLower = Math.floor(tickLower / spacing) * spacing;
        tickUpper = Math.floor(tickUpper / spacing) * spacing;

        return { tickLower, tickUpper };
    }

    // 7. Validate Range (Smart Compounding)
    validateRange(position, price, indicators = {}) {
        // Check 1: Price in Range?
        const lowerPrice = Math.pow(1.0001, position.tickLower);
        const upperPrice = Math.pow(1.0001, position.tickUpper);

        if (price < lowerPrice || price > upperPrice) return false; // Out of range, must rebalance

        // Check 2: Trend Alignment (Directional Logic)
        const trend = indicators.trend || 'NEUTRAL';
        const width = (upperPrice - lowerPrice) / price; // Approx width

        // Calculate where the center *should* be based on current trend
        const { tickLower: optimalLower, tickUpper: optimalUpper } = this.getRangeTicks(price, width, indicators);

        // If current range is significantly different from optimal range, return false
        // "Significantly" = Center deviates by more than X%?
        // Or simply check if the optimal range overlaps well?

        // Let's check if the current center is "on the wrong side" of the price given the trend.
        const currentCenterTick = (position.tickLower + position.tickUpper) / 2;
        const currentCenterPrice = Math.pow(1.0001, currentCenterTick);

        if (trend === 'UP') {
            // We want Center > Price (to hold ETH? No, wait. See getRangeTicks logic)
            // In getRangeTicks: UP -> Center = Price * (1 + Bias). So Center > Price.
            // If current Center < Price, we are misaligned (holding USDC when we want ETH? No, holding ETH when we want... wait).
            // Let's trust getRangeTicks.
            // If optimal center is > Price, and current center is < Price, we are misaligned.
            if (currentCenterPrice < price) return false; // We are bearishly positioned in a bull trend
        } else if (trend === 'DOWN') {
            // We want Center < Price.
            if (currentCenterPrice > price) return false; // We are bullishly positioned in a bear trend
        }

        return true; // Range is healthy
    }
}
