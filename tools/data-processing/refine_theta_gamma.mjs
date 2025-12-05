import fs from 'fs';
import path from 'path';

// Load the theta/gamma data
const dataPath = path.join(process.cwd(), 'data', 'theta_gamma_analysis.json');
const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));

console.log('📊 Refining Theta/Gamma Analysis...\n');
console.log(`   Loaded ${data.length} data points\n`);

// 1. Calculate Correlation Coefficient (Pearson)
function calculateCorrelation(x, y) {
    const n = x.length;
    const sumX = x.reduce((a, b) => a + b, 0);
    const sumY = y.reduce((a, b) => a + b, 0);
    const sumXY = x.reduce((sum, xi, i) => sum + xi * y[i], 0);
    const sumX2 = x.reduce((sum, xi) => sum + xi * xi, 0);
    const sumY2 = y.reduce((sum, yi) => sum + yi * yi, 0);

    const numerator = n * sumXY - sumX * sumY;
    const denominator = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));

    return numerator / denominator;
}

const fees = data.map(d => d.feesUSD);
const volatility = data.map(d => d.volatility);
const correlation = calculateCorrelation(fees, volatility);

console.log('📈 Correlation Analysis:');
console.log(`   Theta-Gamma Correlation: ${correlation.toFixed(4)}`);
console.log(`   Interpretation: ${Math.abs(correlation) > 0.7 ? 'Strong' : Math.abs(correlation) > 0.4 ? 'Moderate' : 'Weak'} ${correlation > 0 ? 'positive' : 'negative'} relationship\n`);

// 2. Calculate Theta/Gamma Ratio (Risk-Adjusted Fee Revenue)
const ratios = data.map(d => {
    const vol = d.volatility || 0.0001; // Avoid division by zero
    return {
        block: d.block,
        ratio: d.feesUSD / vol,
        fees: d.feesUSD,
        volatility: d.volatility
    };
});

// Sort by ratio to find best periods
const topPeriods = ratios
    .filter(r => r.fees > 0 && r.volatility > 0)
    .sort((a, b) => b.ratio - a.ratio)
    .slice(0, 10);

console.log('🏆 Top 10 Risk-Adjusted Fee Periods (Highest Theta/Gamma):');
topPeriods.forEach((p, i) => {
    console.log(`   ${i + 1}. Block ${p.block}: Ratio ${p.ratio.toFixed(2)} (Fees: $${p.fees.toFixed(2)}, Vol: ${p.volatility.toFixed(6)})`);
});
console.log('');

// 3. Calculate "Fee Sharpe Ratio" (Mean Fee / Std Dev of Fees)
const meanFees = fees.reduce((a, b) => a + b, 0) / fees.length;
const variance = fees.reduce((sum, f) => sum + Math.pow(f - meanFees, 2), 0) / fees.length;
const stdDev = Math.sqrt(variance);
const feeSharpe = meanFees / stdDev;

console.log('💰 Fee Revenue Statistics:');
console.log(`   Mean Fees: $${meanFees.toFixed(2)}`);
console.log(`   Std Dev: $${stdDev.toFixed(2)}`);
console.log(`   Fee Sharpe: ${feeSharpe.toFixed(4)} (higher = more consistent fees)\n`);

// 4. Drawdown Analysis (for fees)
let peak = fees[0];
let maxDrawdown = 0;
let currentDrawdown = 0;

for (const fee of fees) {
    if (fee > peak) peak = fee;
    currentDrawdown = (peak - fee) / peak;
    if (currentDrawdown > maxDrawdown) maxDrawdown = currentDrawdown;
}

console.log('📉 Fee Drawdown Analysis:');
console.log(`   Max Drawdown: ${(maxDrawdown * 100).toFixed(2)}%`);
console.log(`   Peak Fee: $${peak.toFixed(2)}\n`);

// 5. Identify Market Regimes
const lowVolPeriods = data.filter(d => d.volatility < 0.5 && d.feesUSD > meanFees);
const highVolPeriods = data.filter(d => d.volatility > 1.5);

console.log('🎯 Market Regime Analysis:');
console.log(`   Low Vol + High Fees: ${lowVolPeriods.length} periods (${(lowVolPeriods.length / data.length * 100).toFixed(1)}%)`);
console.log(`   High Volatility: ${highVolPeriods.length} periods (${(highVolPeriods.length / data.length * 100).toFixed(1)}%)\n`);

// 6. Save Enhanced Analysis
const enhancedAnalysis = {
    summary: {
        totalPeriods: data.length,
        correlation: correlation,
        meanFees: meanFees,
        stdDevFees: stdDev,
        feeSharpe: feeSharpe,
        maxDrawdown: maxDrawdown,
        peakFee: peak
    },
    topPeriods: topPeriods,
    regimes: {
        lowVolHighFees: lowVolPeriods.length,
        highVol: highVolPeriods.length
    },
    rawData: data
};

const outputPath = path.join(process.cwd(), 'data', 'theta_gamma_enhanced.json');
fs.writeFileSync(outputPath, JSON.stringify(enhancedAnalysis, null, 2));

console.log(`✅ Enhanced analysis saved to ${outputPath}`);
