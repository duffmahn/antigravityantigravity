import { Strategy } from './Strategy.mjs';

export class TrendFollowingStrategy extends Strategy {
    constructor(config = {}) {
        super(config);
        // baseWidth inherited from base Strategy
        this.trendBuffer = config.trendBuffer || 0.02;
    }

    async analyze(price, indicators, position) {
        const { ema } = indicators;
        let trend = "NEUTRAL";
        let skew = 0;

        if (ema) {
            if (price > ema) {
                trend = "UPTREND";
                skew = this.trendBuffer; // Shift range up
            } else {
                trend = "DOWNTREND";
                skew = -this.trendBuffer; // Shift range down
            }
        }

        const lowerPrice = Math.pow(1.0001, position.tickLower);
        const upperPrice = Math.pow(1.0001, position.tickUpper);

        if (price < lowerPrice || price > upperPrice) {
            // Calculate skewed range
            // If Uptrend, we want range to be [Price - Width + Skew, Price + Width + Skew]?
            // Or just center it higher?
            // Let's say we center the range at Price * (1 + skew)

            const centerPrice = price * (1 + skew);
            const newRange = this.getRangeTicks(centerPrice, this.baseWidth);

            return {
                shouldRebalance: true,
                newRange,
                reason: `TREND_FOLLOWING | ${trend}`,
                meta: { trend, skew }
            };
        }

        return { shouldRebalance: false };
    }
}
