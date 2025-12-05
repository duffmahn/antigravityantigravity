import config from '../core/ConfigManager.mjs';

export class Strategy {
    constructor(runtimeConfig = {}) {
        // Merge: ConfigManager defaults → runtime overrides
        const defaults = config.getStrategy('_defaults');
        this.config = { ...defaults, ...runtimeConfig };

        // Common properties from config
        this.baseWidth = this.config.baseWidth;
        this.minWidth = this.config.minWidth;
        this.maxWidth = this.config.maxWidth;
        this.tickSpacing = this.config.tickSpacing;
    }

    /**
     * Analyzes the market and returns a trading signal.
     * @param {number} price - Current asset price
     * @param {Object} indicators - Technical indicators (BB, RSI, EMA)
     * @param {Object} position - Current active position (tickLower, tickUpper)
     * @returns {Object} { shouldRebalance: boolean, newRange: { tickLower, tickUpper } | null, reason: string }
     */
    async analyze(price, indicators, position) {
        throw new Error("Method 'analyze' must be implemented.");
    }

    /**
     * Helper to calculate ticks from price and width
     */
    getRangeTicks(price, width, tickSpacing = this.tickSpacing || 60) {
        const lowerPrice = price * (1 - width);
        const upperPrice = price * (1 + width);

        const priceToTick = (p) => Math.floor(Math.log(p) / Math.log(1.0001));

        let tickLower = priceToTick(lowerPrice);
        let tickUpper = priceToTick(upperPrice);

        tickLower = Math.floor(tickLower / tickSpacing) * tickSpacing;
        tickUpper = Math.ceil(tickUpper / tickSpacing) * tickSpacing;

        return { tickLower, tickUpper };
    }
}
