import fs from 'fs';
import path from 'path';

const csvPath = path.join(process.cwd(), 'data', 'theta_gamma_data.csv');
const jsonPath = path.join(process.cwd(), 'data', 'market_history.json');

if (!fs.existsSync(csvPath)) {
    console.error("CSV file not found:", csvPath);
    process.exit(1);
}

const csvData = fs.readFileSync(csvPath, 'utf8');
const lines = csvData.trim().split('\n');
const headers = lines[0].split(',');

const history = lines.slice(1).map(line => {
    const values = line.split(',').map(Number);
    // CSV: Block,Price,VolumeUSD,FeesUSD,Volatility,RSI,BBWidth
    // JSON expects: { timestamp, eth_price, market_summary: { eth_price } }

    // We don't have real timestamps in CSV, but we have blocks.
    // Let's fake timestamps starting from now backwards, or just use ISO string if we had it.
    // The CSV doesn't have timestamps.
    // We'll just use a placeholder timestamp.

    return {
        timestamp: new Date().toISOString(), // Mock timestamp
        eth_price: values[1],
        market_summary: {
            eth_price: values[1]
        }
    };
});

fs.writeFileSync(jsonPath, JSON.stringify(history, null, 2));
console.log(`✅ Converted ${history.length} records to ${jsonPath}`);
