import { Strategy } from './Strategy.mjs';

export class QuartersTheoryStrategy extends Strategy {
    constructor(config) {
        super(config);
        this.quarterSize = config.quarterSize || 250;
    }

    async analyze(price, indicators, position, portfolio) {
        // Calculate the "Room"
        let floor = Math.floor(price / this.quarterSize) * this.quarterSize;
        let ceiling = floor + this.quarterSize;

        // WHALE DEFENSE (Controlled by Evolution)
        // whaleReaction: 0 = Ignore, 1 = React
        const whaleSignal = indicators.whaleData && indicators.whaleData.count > 0 ? { type: 'BUY' } : null; // Simplified signal for backtest since we only have count

        if (this.config.whaleReaction === 1 && whaleSignal) {
            // In backtest we only have count, let's assume high count = volatility = widen range
            floor -= this.quarterSize;
            ceiling += this.quarterSize;
        }

        // BTC SENSITIVITY (Cross-Asset Intelligence)
        // btcSensitivity: 0 = Ignore, 1 = React to ETH/BTC weakness
        // If ETH is weakening against BTC (Ratio dropping), it might mean ETH is about to dump or lag.
        // We widen the range to avoid getting stopped out during the correction.
        if (this.config.btcSensitivity === 1 && indicators.ethBtcRatio) {
            // Simple logic: If Ratio < 0.04 (Arbitrary low for this example, or use MA)
            // Better: If we had history of ratio, we could check trend. 
            // For now, let's assume if Ratio < 0.035 (Weak ETH), we play defensive.
            if (indicators.ethBtcRatio < 0.035) {
                floor -= this.quarterSize;
                ceiling += this.quarterSize;
            }
        }

        // Check if current price is out of active range
        // We use a small buffer to avoid rebalancing exactly on the line if it jitters
        // But for strict Quarters Theory, we want to be in the correct room.

        const lowerPrice = Math.pow(1.0001, position.tickLower);
        const upperPrice = Math.pow(1.0001, position.tickUpper);

        // Check if we are already in the correct room (approximate check due to tick math)
        // We allow 1% tolerance for "being in the room" to avoid micro-rebalances at the edges
        // actually, let's be strict: if price < floor or price > ceiling, we move.

        const isOutOfRoom = price < lowerPrice || price > upperPrice;

        // Also check if our current range *matches* the room. 
        // If we are "in range" but the range is 3000-3500 and we want 3000-3250, we should rebalance.
        // So we calculate target ticks.

        const priceToTick = (p) => Math.floor(Math.log(p) / Math.log(1.0001));
        const targetTickLower = priceToTick(floor);
        const targetTickUpper = priceToTick(ceiling);

        // Align to tick spacing (60 for 0.05% pool usually, or whatever the pool is)
        // We'll assume the helper does the spacing alignment, but we need to pass the "width" concept differently
        // The helper getRangeTicks uses width %. We need absolute ticks.

        // Let's manually align
        const tickSpacing = 60;
        const alignedTickLower = Math.floor(targetTickLower / tickSpacing) * tickSpacing;
        const alignedTickUpper = Math.ceil(targetTickUpper / tickSpacing) * tickSpacing;

        // Check if current position matches target
        const isMisaligned = Math.abs(position.tickLower - alignedTickLower) > tickSpacing ||
            Math.abs(position.tickUpper - alignedTickUpper) > tickSpacing;

        if (isMisaligned) {
            return {
                shouldRebalance: true,
                newRange: { tickLower: alignedTickLower, tickUpper: alignedTickUpper },
                reason: `QUARTERS_SHIFT | New Room: ${floor} - ${ceiling}`,
                meta: { floor, ceiling }
            };
        }

        return { shouldRebalance: false };
    }

    getRangeTicks(price, width) {
        // Ignore width, use quarterSize
        const floor = Math.floor(price / this.quarterSize) * this.quarterSize;
        const ceiling = floor + this.quarterSize;

        const priceToTick = (p) => Math.floor(Math.log(p) / Math.log(1.0001));
        const targetTickLower = priceToTick(floor);
        const targetTickUpper = priceToTick(ceiling);

        const tickSpacing = 60;
        const tickLower = Math.floor(targetTickLower / tickSpacing) * tickSpacing;
        const tickUpper = Math.ceil(targetTickUpper / tickSpacing) * tickSpacing;

        return { tickLower, tickUpper };
    }
}
