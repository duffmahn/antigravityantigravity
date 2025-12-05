import { Strategy } from './Strategy.mjs';

export class BollingerBandStrategy extends Strategy {
    constructor(config = {}) {
        super(config);
        // baseWidth is now inherited from base Strategy via ConfigManager
    }

    async analyze(price, indicators, position) {
        const { bb, rsi, ema } = indicators;
        let dynamicWidth = this.baseWidth;
        let signal = "NEUTRAL";

        if (bb) {
            // Adjust width based on BB bandwidth
            dynamicWidth = Math.max(this.baseWidth, bb.bandwidth);

            if (price > bb.upper) signal = "OVERBOUGHT (BB)";
            else if (price < bb.lower) signal = "OVERSOLD (BB)";
        }

        // Check if current price is out of active range
        const lowerPrice = Math.pow(1.0001, position.tickLower);
        const upperPrice = Math.pow(1.0001, position.tickUpper);

        if (price < lowerPrice || price > upperPrice) {
            // Rebalance needed
            const newRange = this.getRangeTicks(price, dynamicWidth);
            return {
                shouldRebalance: true,
                newRange,
                reason: `OUT_OF_RANGE | ${signal}`,
                meta: { dynamicWidth, signal }
            };
        }

        return { shouldRebalance: false };
    }
}
