import { Strategy } from './Strategy.mjs';
import config from '../core/ConfigManager.mjs';

export class RSI_MACD_Strategy extends Strategy {
    constructor(runtimeConfig = {}) {
        super(runtimeConfig);
        // Load RSI_MACD specific params from ConfigManager
        const strategyConfig = config.getStrategy('RSI_MACD', runtimeConfig);
        this.rsiPeriod = strategyConfig.rsiPeriod || 14;
        this.rsiOverbought = strategyConfig.rsiOverbought || 70;
        this.rsiOversold = strategyConfig.rsiOversold || 30;
        // baseWidth inherited from base Strategy
    }

    analyze(price, indicators, activePosition) {
        const { rsi, macd } = indicators;

        if (!rsi || !macd) return { shouldRebalance: false };

        // Logic:
        // If RSI > Overbought AND MACD Histogram < 0 (Bearish Divergence/Cross), Sell (Shift Range Up? No, shift down to sell)
        // Wait, if we want to SELL, we want to be in a range where we hold USDC.
        // If Price rises through range, we sell.
        // If we expect price to DROP, we want to be in USDC.
        // So we want to have ALREADY sold.
        // If we are currently holding ETH and signal is BEARISH, we want to sell ETH.
        // We should place our range such that current price is near LOWER tick?
        // If P ~ Lower, we are 100% ETH. As P goes up, we sell.
        // If we expect P to go DOWN, we should sell NOW.
        // Uniswap V3 is passive. We can't "market sell".
        // We can only "rebalance" into a range.
        // If we rebalance into a range [P-width, P], we are 100% USDC (since P > Upper of that range? No P is Upper).
        // If range is [P-width, P], and current price is P. P is at the top. We hold USDC.
        // So if Bearish, set range [P - width, P].
        // If Bullish, set range [P, P + width]. (We hold ETH, profit as it goes up).

        let newRange = null;
        let reason = null;

        const isBullish = rsi < this.rsiOversold && macd.histogram > 0;
        const isBearish = rsi > this.rsiOverbought && macd.histogram < 0;

        if (isBullish) {
            // Bullish: Want to hold ETH. Range [P, P + width]
            // Current Price should be at the BOTTOM of the range.
            const tickLower = this.getTick(price);
            const tickUpper = this.getTick(price * (1 + this.baseWidth));
            newRange = { tickLower, tickUpper };
            reason = `BULLISH (RSI: ${rsi.toFixed(1)}, MACD: ${macd.histogram.toFixed(4)})`;
        } else if (isBearish) {
            // Bearish: Want to hold USDC. Range [P - width, P]
            // Current Price should be at the TOP of the range.
            const tickLower = this.getTick(price * (1 - this.baseWidth));
            const tickUpper = this.getTick(price);
            newRange = { tickLower, tickUpper };
            reason = `BEARISH (RSI: ${rsi.toFixed(1)}, MACD: ${macd.histogram.toFixed(4)})`;
        }

        // Check if we need to rebalance
        // Only rebalance if we have a signal AND we are not already positioned correctly?
        // Or just always rebalance on signal?
        // Let's rebalance if signal is strong.

        if (newRange) {
            // Align to spacing
            newRange.tickLower = Math.floor(newRange.tickLower / 60) * 60;
            newRange.tickUpper = Math.ceil(newRange.tickUpper / 60) * 60;

            // Simple check: are we already in this range?
            if (activePosition.tickLower === newRange.tickLower && activePosition.tickUpper === newRange.tickUpper) {
                return { shouldRebalance: false };
            }
            return { shouldRebalance: true, newRange, reason };
        }

        // Default: Check if out of range
        const currentLower = Math.pow(1.0001, activePosition.tickLower);
        const currentUpper = Math.pow(1.0001, activePosition.tickUpper);
        if (price < currentLower || price > currentUpper) {
            const { tickLower, tickUpper } = this.getRangeTicks(price, this.baseWidth);
            return { shouldRebalance: true, newRange: { tickLower, tickUpper }, reason: 'OUT_OF_RANGE' };
        }

        return { shouldRebalance: false };
    }

    getTick(price) {
        return Math.floor(Math.log(price) / Math.log(1.0001));
    }
}
