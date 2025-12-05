import { VolatilityAdaptiveStrategy } from './VolatilityAdaptiveStrategy.mjs';

export class DynamicFeeVolStrategy extends VolatilityAdaptiveStrategy {
    constructor(config) {
        super(config);
        this.name = 'DynamicFeeVolStrategy';
    }

    async analyze(price, indicators, position, portfolio) {
        // Get base analysis from parent
        const analysis = await super.analyze(price, indicators, position, portfolio);

        // Vol-Only Dynamic Fee Logic
        const volatility = indicators.volatility || 0.02; // Default 2%

        let suggestedFee = 0.0005; // Base 0.05%

        // Simple Step Function based on Volatility
        if (volatility > 0.05) {
            suggestedFee = 0.01; // 1.00% for Extreme Vol (>5%)
        } else if (volatility > 0.02) {
            suggestedFee = 0.003; // 0.30% for High Vol (>2%)
        } else {
            suggestedFee = 0.0001; // 0.01% for Low Vol (<2%)
        }

        // Attach to analysis
        analysis.suggestedFee = suggestedFee;
        analysis.meta = { ...analysis.meta, volatility, fee: suggestedFee };

        return analysis;
    }
}
