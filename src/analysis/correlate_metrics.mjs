import fs from 'fs';
import path from 'path';
import * as ss from 'simple-statistics';

// Load data
const dataPath = path.join(process.cwd(), 'data', 'theta_gamma_data.csv');
if (!fs.existsSync(dataPath)) {
    console.error(`Error: ${dataPath} not found`);
    process.exit(1);
}

const csvData = fs.readFileSync(dataPath, 'utf8');
const lines = csvData.trim().split('\n');
const headers = lines[0].split(',');

const data = lines.slice(1).map(line => {
    const values = line.split(',').map(Number);
    const row = {};
    headers.forEach((h, i) => row[h] = values[i]);
    return row;
});

// Calculate Theta/Gamma Ratio
data.forEach(d => {
    d.ThetaGammaRatio = d.FeesUSD / (d.Volatility + 1e-9);
});

// Calculate Correlations
function calculateCorrelation(xKey, yKey) {
    const x = data.map(d => d[xKey]);
    const y = data.map(d => d[yKey]);
    return ss.sampleCorrelation(x, y);
}

const metrics = ['FeesUSD', 'Volatility', 'RSI', 'BBWidth', 'ThetaGammaRatio', 'WhaleCount', 'WhaleVolumeUSD'];
const correlations = {};

metrics.forEach(m1 => {
    correlations[m1] = {};
    metrics.forEach(m2 => {
        correlations[m1][m2] = calculateCorrelation(m1, m2);
    });
});

console.log('\n📊 Correlation Matrix:');
console.table(correlations);

// Lead/Lag Analysis: Does Whale Activity (t) predict Volatility (t+1)?
console.log('\n🔮 Lead/Lag Analysis (Whales -> Future Volatility):');
const whaleCounts = data.slice(0, -1).map(d => d.WhaleCount);
const futureVol = data.slice(1).map(d => d.Volatility);
const leadCorrelation = ss.sampleCorrelation(whaleCounts, futureVol);

console.log(`Correlation (WhaleCount[t] vs Volatility[t+1]): ${leadCorrelation.toFixed(4)}`);

if (leadCorrelation > 0.3) {
    console.log("✅ SIGNAL: Whale Activity is a LEADING INDICATOR for Volatility!");
} else {
    console.log("❌ NO SIGNAL: Whale Activity does not strongly predict Volatility.");
}

// Identify Regimes
const ratios = data.map(d => d.ThetaGammaRatio).sort((a, b) => a - b);
const threshold = ss.quantile(ratios, 0.75); // Top 25%

console.log(`\n🎯 High Theta/Gamma Threshold (Top 25%): ${threshold.toFixed(4)}`);

const highRegime = data.filter(d => d.ThetaGammaRatio > threshold);
const lowRegime = data.filter(d => d.ThetaGammaRatio <= threshold);

function getAverage(dataset, key) {
    return ss.mean(dataset.map(d => d[key]));
}

console.log('\n📈 Average Metrics in High Theta/Gamma Regime:');
console.log({
    FeesUSD: getAverage(highRegime, 'FeesUSD').toFixed(4),
    Volatility: getAverage(highRegime, 'Volatility').toFixed(6),
    RSI: getAverage(highRegime, 'RSI').toFixed(2),
    BBWidth: getAverage(highRegime, 'BBWidth').toFixed(6)
});

console.log('\n📉 Average Metrics in Low Theta/Gamma Regime:');
console.log({
    FeesUSD: getAverage(lowRegime, 'FeesUSD').toFixed(4),
    Volatility: getAverage(lowRegime, 'Volatility').toFixed(6),
    RSI: getAverage(lowRegime, 'RSI').toFixed(2),
    BBWidth: getAverage(lowRegime, 'BBWidth').toFixed(6)
});

// Save results
const results = {
    threshold,
    correlations,
    high_regime: {
        FeesUSD: getAverage(highRegime, 'FeesUSD'),
        Volatility: getAverage(highRegime, 'Volatility'),
        RSI: getAverage(highRegime, 'RSI'),
        BBWidth: getAverage(highRegime, 'BBWidth')
    },
    low_regime: {
        FeesUSD: getAverage(lowRegime, 'FeesUSD'),
        Volatility: getAverage(lowRegime, 'Volatility'),
        RSI: getAverage(lowRegime, 'RSI'),
        BBWidth: getAverage(lowRegime, 'BBWidth')
    }
};

fs.writeFileSync(
    path.join(process.cwd(), 'data', 'theta_gamma_analysis.json'),
    JSON.stringify(results, null, 2)
);
console.log(`\n✅ Saved analysis to data/theta_gamma_analysis.json`);
