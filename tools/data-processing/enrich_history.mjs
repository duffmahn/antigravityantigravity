import fs from 'fs';
import path from 'path';

const csvPath = path.join(process.cwd(), 'data', 'theta_gamma_data.csv');
const multiAssetPath = path.join(process.cwd(), 'data', 'market_history_long.json');
const jsonPath = path.join(process.cwd(), 'data', 'enriched_market_history_long.json');

if (!fs.existsSync(csvPath)) {
    console.error("CSV file not found:", csvPath);
    process.exit(1);
}

// Load Multi-Asset Data (Source of Truth for Price/Timestamp)
let multiAssetData = [];
if (fs.existsSync(multiAssetPath)) {
    multiAssetData = JSON.parse(fs.readFileSync(multiAssetPath, 'utf8'));
}

const csvData = fs.readFileSync(csvPath, 'utf8');
const lines = csvData.trim().split('\n');
const headers = lines[0].split(',');

// Strategy: Use MultiAsset data (4400 hours).
// The CSV data (50 blocks) is much shorter.
// We will just overlay the CSV data onto the *end* of the MultiAsset data.

const enrichedHistory = multiAssetData.map((record, index) => {
    // Default values
    let whaleCount = 0;
    let whaleVolumeUSD = 0;
    let volatility = 0;
    let rsi = 50;
    let bbWidth = 0;

    // If we are in the last N records where we have CSV data
    const offset = multiAssetData.length - lines.length + 1;
    if (index >= offset) {
        const csvIndex = index - offset + 1; // +1 to skip header
        if (csvIndex < lines.length) {
            const values = lines[csvIndex].split(',').map(Number);
            // Headers: Block,Price,VolumeUSD,FeesUSD,Volatility,RSI,BBWidth,WhaleCount,WhaleVolumeUSD
            // Indices: 0,    1,    2,        3,      4,         5,  6,      7,         8
            volatility = values[4];
            rsi = values[5];
            bbWidth = values[6];
            whaleCount = values[7] || 0;
            whaleVolumeUSD = values[8] || 0;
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
        whaleData: { count: whaleCount, volume: whaleVolumeUSD },
        volatility,
        rsi,
        bbWidth
    };
});

fs.writeFileSync(jsonPath, JSON.stringify(enrichedHistory, null, 2));
console.log(`✅ Converted ${enrichedHistory.length} enriched long-term records to ${jsonPath}`);
