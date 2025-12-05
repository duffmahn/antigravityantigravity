import { HybridStrategy } from './HybridStrategy.mjs';
import fs from 'fs';
import path from 'path';

/**
 * ThetaGammaOptimizedStrategy
 * 
 * Uses real Theta/Gamma analysis from 6 months of historical data to optimize:
 * 1. Liquidity range width based on current Theta/Gamma ratio
 * 2. Fee tier selection based on volatility regime
 * 3. Position sizing based on risk-adjusted returns
 * 
 * Key Insights from Analysis:
 * - Correlation: 0.375 (weak positive) - fees don't require high volatility
 * - Fee Sharpe: 0.925 - reasonably consistent revenue
 * - Top periods: Theta/Gamma ratio > 7000 (optimal)
 * - 94% of time has high volatility (>1.5)
 */
export class ThetaGammaOptimizedStrategy extends HybridStrategy {
    constructor(config) {
        super(config);
        this.name = 'ThetaGammaOptimizedStrategy';

        // Load historical Theta/Gamma data
        this.thetaGammaData = this.loadThetaGammaData();

        // Optimal thresholds from 6-month analysis
        this.OPTIMAL_RATIO_THRESHOLD = 7000; // Top 10 periods average
        this.GOOD_RATIO_THRESHOLD = 3000;
        this.POOR_RATIO_THRESHOLD = 1000;

        // Correlation-based adjustments
        this.CORRELATION = 0.375; // Weak positive
        this.FEE_SHARPE = 0.925;
    }

    loadThetaGammaData() {
        try {
            const dataPath = path.join(process.cwd(), 'data', 'theta_gamma_enhanced.json');
            if (fs.existsSync(dataPath)) {
                const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
                return {
                    summary: data.summary,
                    topPeriods: data.topPeriods || [],
                    rawData: data.rawData || []
                };
            }
        } catch (e) {
            console.warn('⚠️  Could not load Theta/Gamma data, using defaults');
        }
        return null;
    }

    /**
     * Calculate current Theta/Gamma ratio using real market data
     */
    calculateRealThetaGamma(price, indicators, position, portfolio) {
        const volatility = indicators.volatility || 0.02;
        const volume = indicators.whaleData ? indicators.whaleData.volume : 1000000;

        // Theta (Fee Revenue) = Volume * Fee Tier
        // Use actual fee tier from position or default
        const feeTier = position?.feeTier || 0.0005;
        const theta = volume * feeTier;

        // Gamma (Volatility Risk) = Position Value * Volatility
        // This represents potential impermanent loss
        const positionValue = portfolio.getTotalValue(price);
        const gamma = positionValue * volatility;

        const ratio = gamma > 0 ? theta / gamma : 0;

        return {
            theta,
            gamma,
            ratio,
            volatility,
            volume,
            feeTier
        };
    }

    /**
     * Determine market regime based on Theta/Gamma ratio
     */
    getMarketRegime(ratio, volatility) {
        // Based on 6-month analysis:
        // - Top 10 periods: ratio > 7000
        // - Mean fees: $3,245 with stddev $3,508
        // - 94% high volatility periods

        if (ratio > this.OPTIMAL_RATIO_THRESHOLD) {
            return {
                regime: 'OPTIMAL',
                description: 'High fees, manageable risk',
                widthMultiplier: 0.7, // Narrow range to concentrate liquidity
                aggressiveness: 'HIGH'
            };
        } else if (ratio > this.GOOD_RATIO_THRESHOLD) {
            return {
                regime: 'GOOD',
                description: 'Decent risk-adjusted returns',
                widthMultiplier: 0.85,
                aggressiveness: 'MEDIUM'
            };
        } else if (ratio > this.POOR_RATIO_THRESHOLD) {
            return {
                regime: 'MODERATE',
                description: 'Average conditions',
                widthMultiplier: 1.0,
                aggressiveness: 'LOW'
            };
        } else {
            return {
                regime: 'POOR',
                description: 'High risk, low fees',
                widthMultiplier: 1.5, // Wide range for safety
                aggressiveness: 'DEFENSIVE'
            };
        }
    }

    /**
     * Select optimal fee tier based on volatility and correlation insights
     */
    selectOptimalFeeTier(volatility, ratio) {
        // Correlation is 0.375 (weak positive)
        // This means we can sometimes get high fees without high volatility

        // If ratio is already good, we can be aggressive with lower fees to capture volume
        if (ratio > this.GOOD_RATIO_THRESHOLD && volatility < 0.03) {
            return 0.0001; // 0.01% - volume grab
        }

        // Standard volatility-based tiers
        if (volatility > 0.05) {
            return 0.01; // 1.00% - high vol
        } else if (volatility > 0.02) {
            return 0.003; // 0.30% - medium vol
        } else {
            return 0.0005; // 0.05% - low vol
        }
    }

    /**
     * Enhanced analyze function using Theta/Gamma insights
     */
    async analyze(price, indicators, position, portfolio) {
        // 1. Calculate real Theta/Gamma metrics
        const metrics = this.calculateRealThetaGamma(price, indicators, position, portfolio);
        const { ratio, volatility, theta, gamma } = metrics;

        // 2. Determine market regime
        const regime = this.getMarketRegime(ratio, volatility);

        // 3. Calculate target width
        const bb = indicators.bb;
        let baseWidth = bb ? bb.bandwidth : 0.10;

        // Apply regime-based multiplier
        let targetWidth = baseWidth * regime.widthMultiplier;

        // Clamp to reasonable bounds
        targetWidth = Math.max(0.02, Math.min(targetWidth, 0.40));

        // 4. Select optimal fee tier
        const suggestedFee = this.selectOptimalFeeTier(volatility, ratio);

        // 5. Check if rebalance needed
        if (!position) {
            return {
                shouldRebalance: true,
                newRange: this.getRangeTicks(price, targetWidth, indicators),
                reason: `THETA_GAMMA_OPT | Initial | ${regime.regime} | Ratio: ${ratio.toFixed(0)}`,
                meta: {
                    targetWidth,
                    regime: regime.regime,
                    ratio,
                    theta,
                    gamma,
                    volatility,
                    fee: suggestedFee,
                    aggressiveness: regime.aggressiveness
                },
                suggestedFee
            };
        }

        const lowerPrice = Math.pow(1.0001, position.tickLower);
        const upperPrice = Math.pow(1.0001, position.tickUpper);

        // Out of range check
        if (price < lowerPrice || price > upperPrice) {
            const newRange = this.getRangeTicks(price, targetWidth, indicators);
            return {
                shouldRebalance: true,
                newRange,
                reason: `THETA_GAMMA_OPT | ${regime.regime} | Ratio: ${ratio.toFixed(0)} | Vol: ${(volatility * 100).toFixed(1)}%`,
                meta: {
                    targetWidth,
                    regime: regime.regime,
                    ratio,
                    theta,
                    gamma,
                    volatility,
                    fee: suggestedFee,
                    aggressiveness: regime.aggressiveness
                },
                suggestedFee
            };
        }

        // Regime change check - if we've moved from POOR to OPTIMAL, tighten range
        const currentWidth = (upperPrice - lowerPrice) / price;
        const widthDiff = Math.abs(currentWidth - targetWidth) / currentWidth;

        if (widthDiff > 0.3 && regime.regime === 'OPTIMAL') {
            // Significant improvement in conditions - rebalance to capture more fees
            const newRange = this.getRangeTicks(price, targetWidth, indicators);
            return {
                shouldRebalance: true,
                newRange,
                reason: `THETA_GAMMA_OPT | Regime Upgrade to ${regime.regime} | Ratio: ${ratio.toFixed(0)}`,
                meta: {
                    targetWidth,
                    regime: regime.regime,
                    ratio,
                    theta,
                    gamma,
                    volatility,
                    fee: suggestedFee,
                    aggressiveness: regime.aggressiveness
                },
                suggestedFee
            };
        }

        // No rebalance needed, but update fee suggestion
        return {
            shouldRebalance: false,
            suggestedFee,
            meta: {
                targetWidth,
                regime: regime.regime,
                ratio,
                theta,
                gamma,
                volatility,
                fee: suggestedFee,
                aggressiveness: regime.aggressiveness
            }
        };
    }

    /**
     * Get strategy description for logging
     */
    getDescription() {
        return `Theta/Gamma Optimized Strategy - Uses 6-month historical analysis (Correlation: ${this.CORRELATION}, Fee Sharpe: ${this.FEE_SHARPE}) to optimize liquidity ranges and fee tiers based on risk-adjusted returns.`;
    }
}
