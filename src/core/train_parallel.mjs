import fs from 'fs';
import path from 'path';
import os from 'os';
import { spawn } from 'child_process';
import config from './ConfigManager.mjs';

const CONFIG_PATH = path.join(process.cwd(), 'config', 'strategy_config.json');
const TEMP_CONFIG_DIR = path.join(process.cwd(), 'config', 'temp');
const TEMP_DATA_DIR = path.join(process.cwd(), 'data', 'temp');
const THROTTLE_FILE = '/tmp/antigravity_throttle';

// SAFE PARALLEL CONFIGURATION - Now loaded from ConfigManager
const resourceConfig = config.getResources();
const TOTAL_CORES = os.cpus().length;
const RESERVED_CORES = 4;
const MAX_WORKERS = Math.min(resourceConfig.maxWorkers || 16, TOTAL_CORES - RESERVED_CORES);

// Dynamic worker scaling based on system load
function getSafeWorkerCount() {
    if (fs.existsSync(THROTTLE_FILE)) {
        console.log('⚠️  System throttled - using 50% workers');
        return Math.floor(MAX_WORKERS / 2);
    }
    const workers = Math.floor(MAX_WORKERS * 0.8);
    return Math.max(4, workers);
}

console.log(`🚀 Parallel Training: ${TOTAL_CORES} cores, using up to ${MAX_WORKERS} workers`);

// Ensure temp dirs exist
if (!fs.existsSync(TEMP_CONFIG_DIR)) fs.mkdirSync(TEMP_CONFIG_DIR, { recursive: true });
if (!fs.existsSync(TEMP_DATA_DIR)) fs.mkdirSync(TEMP_DATA_DIR, { recursive: true });

async function train() {
    const WORKER_COUNT = getSafeWorkerCount();
    console.log(`🧬 Starting Parallel Training with ${WORKER_COUNT} workers...`);

    // 1. Load Baseline Config from ConfigManager
    let baseConfig = config.getStrategy('_defaults');

    // Also load legacy config file if exists (backwards compatibility)
    if (fs.existsSync(CONFIG_PATH)) {
        const legacyConfig = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
        baseConfig = { ...baseConfig, ...legacyConfig };
    }

    // 2. Generate Population (Variants)
    const POPULATION_SIZE = resourceConfig.populationSize || (WORKER_COUNT * 2);
    console.log(`   Population size: ${POPULATION_SIZE} (${WORKER_COUNT} parallel workers)`);
    const variants = [];

    // Variant 0: Baseline
    variants.push({ id: 0, config: { ...baseConfig } });

    // Variant 1: Wider Range
    variants.push({ id: 1, config: { ...baseConfig, baseWidth: baseConfig.baseWidth * 1.2, volatilityMultiplier: baseConfig.volatilityMultiplier * 1.1 } });

    // Variant 2: Tighter Range (DISABLED)
    // variants.push({ id: 2, config: { ...baseConfig, baseWidth: baseConfig.baseWidth * 0.8, volatilityMultiplier: baseConfig.volatilityMultiplier * 0.9 } });

    // Variant 3: Faster Compounding (DISABLED)
    // variants.push({ id: 3, config: { ...baseConfig, compoundThreshold: Math.max(1.0, baseConfig.compoundThreshold * 0.5) } });

    // Variant 4: Slower Compounding (DISABLED)
    // variants.push({ id: 4, config: { ...baseConfig, compoundThreshold: baseConfig.compoundThreshold * 2.0 } });

    console.log(`   Spawned ${variants.length} variants.`);

    // 3. Run Parallel Simulations
    const promises = variants.map(variant => {
        return new Promise((resolve, reject) => {
            const configPath = path.join(TEMP_CONFIG_DIR, `config_${variant.id}.json`);
            const historyPath = path.join(TEMP_DATA_DIR, `history_${variant.id}.json`);
            const journalPath = path.join(TEMP_DATA_DIR, `journal_${variant.id}.json`);

            // Write Config
            fs.writeFileSync(configPath, JSON.stringify(variant.config, null, 2));

            // Spawn Worker
            const env = {
                ...process.env,
                EXECUTION_MODE: 'BACKTEST',
                STRATEGY: 'Hybrid',
                STRATEGY_CONFIG_FILE: configPath,
                HISTORY_FILE: historyPath,
                JOURNAL_FILE: journalPath,
                SILENT: 'true' // Suppress logs
            };

            const child = spawn('node', ['scripts/rebalance_bot.mjs'], { env });

            child.on('close', (code) => {
                if (code === 0) {
                    // Read Result
                    if (fs.existsSync(historyPath)) {
                        try {
                            const history = JSON.parse(fs.readFileSync(historyPath, 'utf8'));
                            const result = history[history.length - 1]; // Last run
                            resolve({ ...variant, result });
                        } catch (e) {
                            resolve({ ...variant, error: 'Read Error' });
                        }
                    } else {
                        resolve({ ...variant, error: 'No Output' });
                    }
                } else {
                    resolve({ ...variant, error: `Exit Code ${code}` });
                }
            });
        });
    });

    const results = await Promise.all(promises);

    // 4. Evaluate & Select
    let bestVariant = null;
    let bestScore = -Infinity;
    const dbEntries = [];
    const DB_PATH = path.join(process.cwd(), 'data', 'learning_db.json');

    console.log("\n📊 Results:");
    results.forEach(r => {
        if (r.error) {
            console.log(`   Variant ${r.id}: ❌ Failed (${r.error})`);
            return;
        }

        const pnl = r.result.pnl || 0;
        const pnlPercent = r.result.pnlPercent || 0;
        const trades = r.result.trades || 0;

        // Score: Simple PnL for now (could be Sharpe)
        const score = pnl;

        console.log(`   Variant ${r.id}: PnL $${pnl.toFixed(2)} (${pnlPercent.toFixed(2)}%) | Trades: ${trades}`);

        // Prepare DB Entry
        dbEntries.push({
            timestamp: new Date().toISOString(),
            variant_id: r.id,
            config: r.config,
            result: { pnl, pnlPercent, trades, duration: r.result.duration },
            score
        });

        if (score > bestScore) {
            bestScore = score;
            bestVariant = r;
        }
    });

    // Save to Learning DB
    let learningDB = { history: [] };
    if (fs.existsSync(DB_PATH)) {
        try {
            const content = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
            if (Array.isArray(content)) {
                learningDB.history = content;
            } else if (content.history && Array.isArray(content.history)) {
                learningDB = content;
            }
        } catch (e) { }
    }
    learningDB.history.push(...dbEntries);
    fs.writeFileSync(DB_PATH, JSON.stringify(learningDB, null, 2));
    console.log(`💾 Saved ${dbEntries.length} entries to learning_db.json`);

    if (bestVariant) {
        console.log(`\n🏆 Winner: Variant ${bestVariant.id} (Score: ${bestScore.toFixed(2)})`);

        // 5. Update Config
        // Only update if it beat the baseline (Variant 0) significantly? 
        // Or just always take the best? Let's take the best.
        fs.writeFileSync(CONFIG_PATH, JSON.stringify(bestVariant.config, null, 4));
        console.log("✅ Strategy Config Updated.");
    } else {
        console.log("\n⚠️ No valid results.");
    }

    // Cleanup (Optional, maybe keep for debug)
    // fs.rmSync(TEMP_CONFIG_DIR, { recursive: true, force: true });
    // fs.rmSync(TEMP_DATA_DIR, { recursive: true, force: true });
}

train();
