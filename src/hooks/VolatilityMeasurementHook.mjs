/**
 * VolatilityMeasurementHook
 * 
 * Measures and tracks volatility across multiple timeframes
 * 
 * Features:
 * - Realized volatility (historical price movements)
 * - Implied volatility (from bid-ask spreads)
 * - Multiple timeframes (5min, 1hr, 24hr)
 * - Volatility regime detection
 * - Percentile rankings
 */
export class VolatilityMeasurementHook {
    constructor(config = {}) {
        this.name = 'VolatilityMeasurementHook';

        // Price history storage
        this.priceHistory = new Map(); // poolAddress -> [{price, timestamp}]

        // Volatility windows (in seconds)
        this.windows = {
            SHORT: 300,      // 5 minutes
            MEDIUM: 3600,    // 1 hour
            LONG: 86400      // 24 hours
        };

        // Volatility history for percentile calculation
        this.volHistory = [];
        this.maxHistorySize = 1000; // Keep last 1000 measurements

        // Statistics
        this.stats = {
            totalMeasurements: 0,
            currentVol: {
                short: 0,
                medium: 0,
                long: 0
            },
            regime: 'NORMAL', // LOW | NORMAL | HIGH | EXTREME
            avgVol24h: 0
        };

        console.log('🪝 Volatility Measurement Hook initialized');
        console.log(`   Windows: ${Object.keys(this.windows).length} timeframes`);
    }

    /**
     * After Swap Hook - Record price for volatility calculation
     */
    async afterSwap(context) {
        const { poolKey, currentPrice } = context;
        const poolAddress = poolKey?.pool || context.pool;

        if (!poolAddress || !currentPrice) return;

        // 1. Add price to history
        this.addPrice(poolAddress, currentPrice);

        // 2. Calculate volatility across all windows
        const volatilities = this.calculateAllVolatilities(poolAddress);

        // 3. Determine volatility regime
        const regime = this.determineRegime(volatilities.long);

        // 4. Update statistics
        this.stats.totalMeasurements++;
        this.stats.currentVol = volatilities;
        this.stats.regime = regime;

        // 5. Store in context for other hooks
        context.volatility = {
            ...volatilities,
            regime: regime,
            percentile: this.getVolatilityPercentile(volatilities.long)
        };

        // 6. Log if regime changed
        if (regime !== this.stats.regime) {
            console.log(`\n⚡ Volatility regime change: ${this.stats.regime} → ${regime}`);
            console.log(`   Short: ${(volatilities.short * 100).toFixed(2)}%`);
            console.log(`   Medium: ${(volatilities.medium * 100).toFixed(2)}%`);
            console.log(`   Long: ${(volatilities.long * 100).toFixed(2)}%`);
        }
    }

    /**
     * Before Swap Hook - Provide current volatility estimate
     */
    async beforeSwap(context) {
        const { poolKey } = context;
        const poolAddress = poolKey?.pool || context.pool;

        if (!poolAddress) return;

        // Get latest volatility measurements
        const volatilities = this.calculateAllVolatilities(poolAddress);

        // Add to context for other hooks to use
        context.volatility = {
            ...volatilities,
            regime: this.stats.regime,
            percentile: this.getVolatilityPercentile(volatilities.long)
        };
    }

    /**
     * Add price to history
     */
    addPrice(poolAddress, price) {
        if (!this.priceHistory.has(poolAddress)) {
            this.priceHistory.set(poolAddress, []);
        }

        const history = this.priceHistory.get(poolAddress);
        history.push({
            price: price,
            timestamp: Date.now()
        });

        // Keep only last 24 hours of data
        const cutoff = Date.now() - this.windows.LONG;
        const filtered = history.filter(p => p.timestamp > cutoff);
        this.priceHistory.set(poolAddress, filtered);
    }

    /**
     * Calculate volatility across all timeframes
     */
    calculateAllVolatilities(poolAddress) {
        return {
            short: this.calculateVolatility(poolAddress, this.windows.SHORT),
            medium: this.calculateVolatility(poolAddress, this.windows.MEDIUM),
            long: this.calculateVolatility(poolAddress, this.windows.LONG)
        };
    }

    /**
     * Calculate realized volatility over a time window
     * Uses log returns and standard deviation
     */
    calculateVolatility(poolAddress, windowSeconds) {
        const history = this.priceHistory.get(poolAddress);
        if (!history || history.length < 2) {
            return 0.02; // Default 2% if no history
        }

        // Filter to window
        const cutoff = Date.now() - (windowSeconds * 1000);
        const windowData = history.filter(p => p.timestamp >= cutoff);

        if (windowData.length < 2) {
            return 0.02;
        }

        // Calculate log returns
        const logReturns = [];
        for (let i = 1; i < windowData.length; i++) {
            const logReturn = Math.log(windowData[i].price / windowData[i - 1].price);
            logReturns.push(logReturn);
        }

        // Calculate mean
        const mean = logReturns.reduce((a, b) => a + b, 0) / logReturns.length;

        // Calculate variance
        const variance = logReturns.reduce((sum, lr) =>
            sum + Math.pow(lr - mean, 2), 0
        ) / logReturns.length;

        // Calculate standard deviation (volatility)
        const volatility = Math.sqrt(variance);

        // Annualize (assuming each period is roughly 1 minute)
        const periodsPerYear = (365 * 24 * 60);
        const annualized = volatility * Math.sqrt(periodsPerYear);

        // Store in history for percentiles
        this.volHistory.push(annualized);
        if (this.volHistory.length > this.maxHistorySize) {
            this.volHistory.shift();
        }

        return annualized;
    }

    /**
     * Determine volatility regime
     */
    determineRegime(vol) {
        if (vol < 0.10) {
            return 'LOW';
        } else if (vol < 0.30) {
            return 'NORMAL';
        } else if (vol < 0.60) {
            return 'HIGH';
        } else {
            return 'EXTREME';
        }
    }

    /**
     * Get volatility percentile
     */
    getVolatilityPercentile(vol) {
        if (this.volHistory.length === 0) return 50;

        const sorted = [...this.volHistory].sort((a, b) => a - b);
        const index = sorted.findIndex(v => v >= vol);

        if (index === -1) return 100;

        return (index / sorted.length) * 100;
    }

    /**
     * Get statistics
     */
    getStats() {
        return {
            ...this.stats,
            shortTerm: (this.stats.currentVol.short * 100).toFixed(2) + '%',
            mediumTerm: (this.stats.currentVol.medium * 100).toFixed(2) + '%',
            longTerm: (this.stats.currentVol.long * 100).toFixed(2) + '%',
            measurementCount: this.stats.totalMeasurements
        };
    }

    /**
     * Log summary
     */
    logSummary() {
        const stats = this.getStats();

        console.log('\n📊 Volatility Measurement Hook Summary:');
        console.log(`   Current Regime: ${stats.regime}`);
        console.log(`   Short-term (5min): ${stats.shortTerm}`);
        console.log(`   Medium-term (1hr): ${stats.mediumTerm}`);
        console.log(`   Long-term (24hr): ${stats.longTerm}`);
        console.log(`   Total Measurements: ${stats.measurementCount}`);
    }
}
