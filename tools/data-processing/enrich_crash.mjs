import fs from 'fs';
import path from 'path';

const csvPath = path.join(process.cwd(), 'data', 'theta_gamma_data.csv');
const crashPath = path.join(process.cwd(), 'data', 'market_history_crash.json');
const jsonPath = path.join(process.cwd(), 'data', 'enriched_market_history_crash.json');

if (!fs.existsSync(csvPath)) {
    console.error("CSV file not found:", csvPath);
    process.exit(1);
}

// Load Crash Data
let crashData = [];
if (fs.existsSync(crashPath)) {
    crashData = JSON.parse(fs.readFileSync(crashPath, 'utf8'));
}

const csvData = fs.readFileSync(csvPath, 'utf8');
const lines = csvData.trim().split('\n');

const enrichedHistory = crashData.map((record, index) => {
    // Default values
    let whaleCount = 0;
    let whaleVolumeUSD = 0;
    let volatility = 0;
    let rsi = 50;
    let bbWidth = 0;

    // During the crash (indices 800-810), inject HIGH volatility
    if (index >= 800 && index <= 815) {
        volatility = 0.15; // Extreme volatility (15%)
        whaleCount = 50; // Panic selling whales
        whaleVolumeUSD = 10000000;
        rsi = 10; // Oversold
    } else {
        // Normal data overlay
        const offset = crashData.length - lines.length + 1;
        if (index >= offset) {
            const csvIndex = index - offset + 1;
            if (csvIndex < lines.length) {
                const values = lines[csvIndex].split(',').map(Number);
                volatility = values[4];
                rsi = values[5];
                bbWidth = values[6];
                whaleCount = values[7] || 0;
                whaleVolumeUSD = values[8] || 0;
            }
        }
    }

    return {
        timestamp: record.timestamp,
        price: record.eth_price,
        eth_price: record.eth_price,
        btc_price: record.btc_price,
        eth_btc_ratio: record.eth_btc_ratio,
        ma200: record.ma200,
        trend: record.trend,
        whaleData: { count: whaleCount, volume: whaleVolumeUSD, volatility },
        volatility,
        rsi,
        bbWidth
    };
});

fs.writeFileSync(jsonPath, JSON.stringify(enrichedHistory, null, 2));
console.log(`✅ Converted ${enrichedHistory.length} enriched crash records to ${jsonPath}`);
