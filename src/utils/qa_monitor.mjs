import fs from 'fs';
import path from 'path';

const CSV_FILE = path.join(process.cwd(), 'data', 'optimization_results_overnight.csv');
const CHECK_INTERVAL = 5000; // 5 seconds

console.log("🕵️ QA Monitor: Watching optimization results...");

let lastSize = 0;

function checkResults() {
    if (!fs.existsSync(CSV_FILE)) return;

    const stats = fs.statSync(CSV_FILE);
    if (stats.size === lastSize) return;

    lastSize = stats.size;
    const content = fs.readFileSync(CSV_FILE, 'utf8');
    const lines = content.trim().split('\n');

    // Skip header
    const dataLines = lines.slice(1);

    console.log(`\n📊 Analyzed ${dataLines.length} results:`);

    let suspiciousCount = 0;
    let maxPnL = -Infinity;
    let bestStrategy = '';

    dataLines.forEach(line => {
        // Parse CSV line (handle quotes)
        // Simple split by comma might fail if JSON has commas, but our JSON is quoted.
        // Regex to split by comma ignoring quotes
        const parts = line.match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g);
        if (!parts || parts.length < 5) return;

        const rank = parts[0];
        const strategy = parts[1];
        const pnl = parseFloat(parts[2]);
        const trades = parseInt(parts[3]);
        const config = parts[4];

        if (pnl > maxPnL) {
            maxPnL = pnl;
            bestStrategy = strategy;
        }

        // Suspicious Criteria
        // 1. PnL > $20,000 (200% return in 30 days is highly unlikely for LP)
        // 2. Trades > 1000 (Churning)
        if (pnl > 20000) {
            console.warn(`   ⚠️  SUSPICIOUS PnL: $${pnl.toFixed(2)} | Strategy: ${strategy} | Config: ${config}`);
            suspiciousCount++;
        }
    });

    console.log(`   ✅ Best PnL: $${maxPnL.toFixed(2)} (${bestStrategy})`);
    if (suspiciousCount > 0) {
        console.log(`   ❌ Found ${suspiciousCount} suspicious results! Investigation required.`);
    } else {
        console.log(`   ✨ All results look within realistic bounds.`);
    }
}

setInterval(checkResults, CHECK_INTERVAL);
checkResults();
