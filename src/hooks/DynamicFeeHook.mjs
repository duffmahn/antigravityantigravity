/**
 * DynamicFeeHook
 * 
 * Uniswap V4 Hook that dynamically adjusts pool fees based on:
 * - Market volatility (Gamma)
 * - Trading volume (Theta)
 * - MEV risk level
 * - Theta/Gamma ratio
 * 
 * This is a TRUE dynamic fee hook that modifies pool fees in real-time
 * based on market conditions, unlike DynamicFeeStrategy which only suggests fees.
 */
export class DynamicFeeHook {
    constructor(config = {}) {
        this.name = 'DynamicFeeHook';

        // Fee tiers (in basis points, 1 bp = 0.01%)
        this.FEE_TIERS = {
            ULTRA_LOW: 0.0001,   // 0.01% - Volume grab
            LOW: 0.0005,         // 0.05% - Base fee
            MEDIUM: 0.003,       // 0.30% - Standard
            HIGH: 0.01,          // 1.00% - High volatility
            EXTREME: 0.03        // 3.00% - Crash protection
        };

        // Current fee
        this.currentFee = this.FEE_TIERS.LOW;

        // Fee change cooldown (prevent too frequent changes)
        this.lastFeeChange = Date.now();
        this.feeChangeCooldown = config.feeChangeCooldown || 60000; // 1 minute

        // Statistics
        this.stats = {
            totalFeeChanges: 0,
            totalFeesCollected: 0,
            avgFee: 0,
            feeHistory: []
        };

        console.log('🪝 Dynamic Fee Hook initialized');
        console.log(`   Fee Tiers: ${Object.keys(this.FEE_TIERS).length}`);
    }

    /**
     * After Swap Hook
     * 
     * Dynamically adjusts fee based on post-swap conditions
     * This is called AFTER each swap to update fees for the NEXT swap
     */
    async afterSwap(context) {
        const { price, indicators, portfolio, volume } = context;

        // 1. Calculate Theta/Gamma ratio
        const thetaGamma = this.calculateThetaGammaRatio(price, indicators, portfolio, volume);

        // 2. Determine optimal fee
        const newFee = this.determineOptimalFee(thetaGamma, indicators);

        // 3. Check if we should change the fee
        if (this.shouldChangeFee(newFee)) {
            this.changeFee(newFee, thetaGamma);
        }

        // 4. Track fees collected
        if (volume) {
            const feesCollected = volume * this.currentFee;
            this.stats.totalFeesCollected += feesCollected;
        }
    }

    /**
     * Before Swap Hook
     * 
     * Can also adjust fees BEFORE swap based on mempool conditions
     */
    async beforeSwap(context) {
        const { indicators } = context;

        // Emergency fee increase if MEV attack detected
        if (context.mevRiskLevel && context.mevRiskLevel > 80) {
            console.log('\n🚨 Dynamic Fee Hook: MEV attack detected!');
            console.log(`   Emergency fee increase to ${(this.FEE_TIERS.HIGH * 100).toFixed(2)}%`);

            this.currentFee = this.FEE_TIERS.HIGH;
            context.currentFee = this.currentFee;
        }

        // Pass current fee to context
        context.currentFee = this.currentFee;
    }

    /**
     * Calculate Theta/Gamma ratio
     */
    calculateThetaGammaRatio(price, indicators, portfolio, volume) {
        const volatility = indicators?.volatility || 0.02;
        const tradingVolume = volume || (indicators?.whaleData?.volume || 1000000);
        const positionValue = portfolio.getTotalValue(price);

        // Theta (fee revenue) = Volume * Current Fee
        const theta = tradingVolume * this.currentFee;

        // Gamma (volatility risk) = Position Value * Volatility * 0.1
        const gamma = positionValue * volatility * 0.1;

        const ratio = gamma > 0 ? theta / gamma : 0;

        return {
            theta,
            gamma,
            ratio,
            volatility,
            volume: tradingVolume
        };
    }

    /**
     * Determine optimal fee based on market conditions
     */
    determineOptimalFee(thetaGamma, indicators) {
        const { ratio, volatility } = thetaGamma;

        // 1. Extreme volatility (crash protection)
        if (volatility > 0.10) {
            return this.FEE_TIERS.EXTREME; // 3.00%
        }

        // 2. Very high volatility
        if (volatility > 0.05) {
            return this.FEE_TIERS.HIGH; // 1.00%
        }

        // 3. Theta/Gamma ratio-based logic
        if (ratio < 1.0) {
            // Risk > Reward: Increase fees
            return this.FEE_TIERS.HIGH; // 1.00%
        } else if (ratio < 3.0) {
            // Moderate risk: Standard fees
            return this.FEE_TIERS.MEDIUM; // 0.30%
        } else if (ratio > 10.0) {
            // Low risk, high volume: Grab market share
            return this.FEE_TIERS.ULTRA_LOW; // 0.01%
        } else {
            // Normal conditions
            return this.FEE_TIERS.LOW; // 0.05%
        }
    }

    /**
     * Check if fee should be changed
     */
    shouldChangeFee(newFee) {
        // 1. Fee hasn't changed
        if (newFee === this.currentFee) {
            return false;
        }

        // 2. Cooldown period
        const timeSinceLastChange = Date.now() - this.lastFeeChange;
        if (timeSinceLastChange < this.feeChangeCooldown) {
            return false;
        }

        // 3. Fee change is significant (>10% difference)
        const feeChangePct = Math.abs(newFee - this.currentFee) / this.currentFee;
        if (feeChangePct < 0.1) {
            return false; // Less than 10% change, not worth it
        }

        return true;
    }

    /**
     * Change the fee
     */
    changeFee(newFee, thetaGamma) {
        const oldFee = this.currentFee;
        this.currentFee = newFee;
        this.lastFeeChange = Date.now();
        this.stats.totalFeeChanges++;

        // Record in history
        this.stats.feeHistory.push({
            timestamp: Date.now(),
            oldFee,
            newFee,
            ratio: thetaGamma.ratio,
            volatility: thetaGamma.volatility
        });

        // Keep only last 100 changes
        if (this.stats.feeHistory.length > 100) {
            this.stats.feeHistory.shift();
        }

        console.log(`\n💰 Dynamic Fee Hook: Fee changed`);
        console.log(`   Old Fee: ${(oldFee * 100).toFixed(2)}%`);
        console.log(`   New Fee: ${(newFee * 100).toFixed(2)}%`);
        console.log(`   Theta/Gamma Ratio: ${thetaGamma.ratio.toFixed(2)}`);
        console.log(`   Volatility: ${(thetaGamma.volatility * 100).toFixed(2)}%`);
    }

    /**
     * Get current fee (for external use)
     */
    getCurrentFee() {
        return this.currentFee;
    }

    /**
     * Get statistics
     */
    getStats() {
        const avgFee = this.stats.feeHistory.length > 0
            ? this.stats.feeHistory.reduce((sum, h) => sum + h.newFee, 0) / this.stats.feeHistory.length
            : this.currentFee;

        return {
            ...this.stats,
            currentFee: this.currentFee,
            currentFeePct: (this.currentFee * 100).toFixed(2) + '%',
            avgFee: avgFee,
            avgFeePct: (avgFee * 100).toFixed(2) + '%',
            totalFeesCollectedUSD: this.stats.totalFeesCollected.toFixed(2)
        };
    }

    /**
     * Log summary
     */
    logSummary() {
        const stats = this.getStats();

        console.log('\n📊 Dynamic Fee Hook Summary:');
        console.log(`   Current Fee: ${stats.currentFeePct}`);
        console.log(`   Total Fee Changes: ${stats.totalFeeChanges}`);
        console.log(`   Average Fee: ${stats.avgFeePct}`);
        console.log(`   Total Fees Collected: $${stats.totalFeesCollectedUSD}`);

        if (this.stats.feeHistory.length > 0) {
            const recentChanges = this.stats.feeHistory.slice(-5);
            console.log('\n   Recent Fee Changes:');
            recentChanges.forEach((change, i) => {
                console.log(`   ${i + 1}. ${(change.oldFee * 100).toFixed(2)}% → ${(change.newFee * 100).toFixed(2)}% (Ratio: ${change.ratio.toFixed(2)})`);
            });
        }
    }
}
