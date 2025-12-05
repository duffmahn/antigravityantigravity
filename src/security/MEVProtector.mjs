import { parseAbiItem, formatUnits } from 'viem';

/**
 * MEVProtector
 * 
 * Detects and protects against MEV attacks including:
 * 1. Sandwich attacks (front-run + back-run)
 * 2. Front-running
 * 3. Just-In-Time (JIT) liquidity attacks
 * 
 * Uses mempool analysis and transaction pattern recognition
 */
export class MEVProtector {
    constructor(client, poolAddress, config = {}) {
        this.client = client;
        this.poolAddress = poolAddress;

        // Configuration
        this.config = {
            sandwichDetectionWindow: config.sandwichDetectionWindow || 5000, // 5 seconds
            minSuspiciousGasPrice: config.minSuspiciousGasPrice || 1.5, // 1.5x average
            jitLiquidityThreshold: config.jitLiquidityThreshold || 100000, // $100k
            protectionMode: config.protectionMode || 'DEFENSIVE', // DEFENSIVE | AGGRESSIVE | PASSIVE
            ...config
        };

        // Flashbots integration
        if (config.flashbotsConfig) {
            const FlashbotsProtectClient = require('./FlashbotsProtectClient.mjs').FlashbotsProtectClient;
            this.flashbotsClient = new FlashbotsProtectClient(config.flashbotsConfig);
        } else {
            this.flashbotsClient = null;
        }

        // State
        this.pendingTransactions = [];
        this.suspiciousPatterns = [];
        this.mevEvents = [];
        this.gasBaseline = null;

        // Statistics
        this.stats = {
            totalSandwichAttempts: 0,
            totalFrontRuns: 0,
            totalJITAttacks: 0,
            protectedTransactions: 0,
            estimatedSavings: 0,
            flashbotsSubmissions: 0
        };
    }

    /**
     * Start monitoring for MEV activity
     */
    async start() {
        console.log('🛡️  MEV Protector: Initialized');
        console.log(`   Mode: ${this.config.protectionMode}`);

        // Monitor pending transactions
        this.unwatch = this.client.watchPendingTransactions({
            onTransactions: async (hashes) => {
                for (const hash of hashes) {
                    await this.analyzePendingTransaction(hash);
                }
            }
        });

        // Update gas baseline periodically
        this.gasUpdateInterval = setInterval(() => this.updateGasBaseline(), 30000);
        await this.updateGasBaseline();
    }

    /**
     * Stop monitoring
     */
    stop() {
        if (this.unwatch) {
            this.unwatch();
        }
        if (this.gasUpdateInterval) {
            clearInterval(this.gasUpdateInterval);
        }
        console.log('🛡️  MEV Protector: Stopped');
    }

    /**
     * Update gas price baseline for anomaly detection
     */
    async updateGasBaseline() {
        try {
            const gasPrice = await this.client.getGasPrice();
            this.gasBaseline = Number(gasPrice);
        } catch (e) {
            // Fallback to previous baseline
        }
    }

    /**
     * Analyze a pending transaction for MEV patterns
     */
    async analyzePendingTransaction(hash) {
        try {
            const tx = await this.client.getTransaction({ hash });

            if (!tx || !tx.to) return;

            // Check if transaction interacts with our pool
            const isPoolInteraction = tx.to.toLowerCase() === this.poolAddress.toLowerCase();

            if (isPoolInteraction) {
                const analysis = {
                    hash,
                    timestamp: Date.now(),
                    gasPrice: Number(tx.gasPrice || 0),
                    value: Number(tx.value || 0),
                    from: tx.from,
                    to: tx.to,
                    data: tx.data
                };

                // Add to pending queue
                this.pendingTransactions.push(analysis);

                // Clean old transactions
                this.cleanOldTransactions();

                // Detect patterns
                this.detectSandwichAttack(analysis);
                this.detectFrontRunning(analysis);
                this.detectJITLiquidity(analysis);
            }
        } catch (e) {
            // Transaction might be mined already
        }
    }

    /**
     * Detect sandwich attack pattern
     * Pattern: Front-run (buy) -> Victim tx -> Back-run (sell)
     */
    detectSandwichAttack(currentTx) {
        const now = Date.now();
        const window = this.config.sandwichDetectionWindow;

        // Look for suspicious transactions in the window
        const recentTxs = this.pendingTransactions.filter(
            tx => now - tx.timestamp < window && tx.hash !== currentTx.hash
        );

        // Check for high gas price (front-run indicator)
        const avgGas = this.gasBaseline || 1;
        const gasRatio = currentTx.gasPrice / avgGas;

        if (gasRatio > this.config.minSuspiciousGasPrice) {
            // Potential front-run detected
            const pattern = {
                type: 'SANDWICH_ATTEMPT',
                frontRunTx: currentTx.hash,
                timestamp: now,
                gasRatio,
                severity: gasRatio > 2.0 ? 'HIGH' : 'MEDIUM'
            };

            this.suspiciousPatterns.push(pattern);
            this.stats.totalSandwichAttempts++;

            console.log(`\n🚨 MEV ALERT: Potential Sandwich Attack`);
            console.log(`   Front-run TX: ${currentTx.hash.slice(0, 10)}...`);
            console.log(`   Gas Ratio: ${gasRatio.toFixed(2)}x`);
            console.log(`   Severity: ${pattern.severity}`);

            this.mevEvents.push(pattern);
        }
    }

    /**
     * Detect front-running
     */
    detectFrontRunning(currentTx) {
        const avgGas = this.gasBaseline || 1;
        const gasRatio = currentTx.gasPrice / avgGas;

        // Very high gas = likely front-running
        if (gasRatio > 3.0) {
            this.stats.totalFrontRuns++;

            console.log(`\n⚠️  MEV ALERT: Front-Running Detected`);
            console.log(`   TX: ${currentTx.hash.slice(0, 10)}...`);
            console.log(`   Gas: ${gasRatio.toFixed(2)}x baseline`);
        }
    }

    /**
     * Detect JIT liquidity attacks
     * Pattern: Large liquidity added right before swap, removed right after
     */
    detectJITLiquidity(currentTx) {
        // Check if this is a large liquidity add
        // This is a simplified check - in production, decode the calldata
        const isLargeValue = currentTx.value > this.config.jitLiquidityThreshold;

        if (isLargeValue) {
            this.stats.totalJITAttacks++;

            console.log(`\n⚠️  MEV ALERT: Potential JIT Liquidity`);
            console.log(`   TX: ${currentTx.hash.slice(0, 10)}...`);
            console.log(`   Value: $${(currentTx.value / 1e18).toFixed(2)}`);
        }
    }

    /**
     * Clean old transactions from queue
     */
    cleanOldTransactions() {
        const now = Date.now();
        const maxAge = this.config.sandwichDetectionWindow * 2;

        this.pendingTransactions = this.pendingTransactions.filter(
            tx => now - tx.timestamp < maxAge
        );

        // Keep only last 100 events
        if (this.mevEvents.length > 100) {
            this.mevEvents = this.mevEvents.slice(-100);
        }
    }

    /**
     * Get protection recommendation for a transaction
     */
    getProtectionRecommendation(txParams) {
        const recentSandwiches = this.suspiciousPatterns.filter(
            p => Date.now() - p.timestamp < 10000 // Last 10 seconds
        ).length;

        const recentMEV = this.mevEvents.filter(
            e => Date.now() - e.timestamp < 30000 // Last 30 seconds
        ).length;

        let recommendation = {
            shouldProceed: true,
            delayMs: 0,
            gasAdjustment: 1.0,
            slippageTolerance: 0.005, // 0.5%
            reason: 'Normal conditions'
        };

        if (this.config.protectionMode === 'PASSIVE') {
            return recommendation;
        }

        // DEFENSIVE mode
        if (recentSandwiches > 0) {
            recommendation = {
                shouldProceed: false,
                delayMs: 5000, // Wait 5 seconds
                gasAdjustment: 0.9, // Use lower gas to avoid being front-run
                slippageTolerance: 0.01, // 1% - wider tolerance
                reason: `Sandwich attack detected (${recentSandwiches} in last 10s)`
            };
        } else if (recentMEV > 3) {
            recommendation = {
                shouldProceed: true,
                delayMs: 2000, // Small delay
                gasAdjustment: 0.95,
                slippageTolerance: 0.008, // 0.8%
                reason: `High MEV activity (${recentMEV} events in last 30s)`
            };
        }

        // AGGRESSIVE mode - fight back
        if (this.config.protectionMode === 'AGGRESSIVE' && recentSandwiches > 0) {
            recommendation.gasAdjustment = 1.2; // Outbid the attacker
            recommendation.delayMs = 0;
        }

        return recommendation;
    }

    /**
     * Get current MEV statistics
     */
    getStats() {
        return {
            ...this.stats,
            recentSandwiches: this.suspiciousPatterns.filter(
                p => Date.now() - p.timestamp < 60000
            ).length,
            recentMEVEvents: this.mevEvents.filter(
                e => Date.now() - e.timestamp < 60000
            ).length,
            pendingCount: this.pendingTransactions.length
        };
    }

    /**
     * Check if it's safe to execute a transaction
     */
    isSafeToExecute() {
        const recommendation = this.getProtectionRecommendation({});
        return recommendation.shouldProceed;
    }

    /**
     * Get MEV risk level (0-100)
     */
    getMEVRiskLevel() {
        const recentSandwiches = this.suspiciousPatterns.filter(
            p => Date.now() - p.timestamp < 30000
        ).length;

        const recentMEV = this.mevEvents.filter(
            e => Date.now() - e.timestamp < 60000
        ).length;

        // Calculate risk score
        let risk = 0;
        risk += recentSandwiches * 30; // Each sandwich = 30 points
        risk += recentMEV * 5; // Each MEV event = 5 points

        return Math.min(100, risk);
    }
}
