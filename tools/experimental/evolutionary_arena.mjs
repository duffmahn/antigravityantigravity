import fs from 'fs';
import path from 'path';
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import { fileURLToPath } from 'url';
import { runBot } from './rebalance_bot.mjs';

const __filename = fileURLToPath(import.meta.url);

// Configuration
const POPULATION_SIZE = 96; // Multiple of 24 cores
const GENERATIONS = 5;
const MUTATION_RATE = 0.2;
const ELITISM_COUNT = 5;
const WORKER_COUNT = 24;

// Genome Definition (Search Space)
const GENOME_RANGES = {
    quarterSize: { min: 50, max: 1000, step: 50, type: 'int' },
    minWidth: { min: 0.01, max: 0.15, step: 0.01, type: 'float' },
    maxWidth: { min: 0.10, max: 0.30, step: 0.01, type: 'float' },
    volatilityMultiplier: { min: 1.0, max: 3.0, step: 0.1, type: 'float' },
    rsiPeriod: { min: 5, max: 30, step: 1, type: 'int' },
    bbWidth: { min: 0.01, max: 0.20, step: 0.01, type: 'float' },
    whaleReaction: { min: 0, max: 1, step: 1, type: 'int' }, // 0 = Ignore, 1 = React
    btcSensitivity: { min: 0, max: 1, step: 1, type: 'int' } // 0 = Ignore, 1 = React
};

if (isMainThread) {
    // --- MAIN THREAD ---

    function randomValue(range) {
        if (range.type === 'int') {
            const steps = Math.floor((range.max - range.min) / range.step);
            return range.min + Math.floor(Math.random() * (steps + 1)) * range.step;
        } else {
            const steps = Math.floor((range.max - range.min) / range.step);
            const val = range.min + Math.floor(Math.random() * (steps + 1)) * range.step;
            return parseFloat(val.toFixed(4));
        }
    }

    function createGenome() {
        const genome = {};
        for (const [key, range] of Object.entries(GENOME_RANGES)) {
            genome[key] = randomValue(range);
        }
        // Strategy selection (simplified: mix of strategies or just one super-strategy?)
        // Let's evolve parameters for a "Hybrid" approach or pick a strategy type too.
        // For now, let's focus on optimizing "VolatilityAdaptive" + "Quarters" hybrid parameters.
        // Actually, let's pick the strategy type as a gene too.
        const strategies = ['QuartersTheory', 'VolatilityAdaptive', 'BollingerBand'];
        genome.strategy = strategies[Math.floor(Math.random() * strategies.length)];
        return genome;
    }

    function crossover(p1, p2) {
        const child = {};
        for (const key of Object.keys(p1)) {
            child[key] = Math.random() > 0.5 ? p1[key] : p2[key];
        }
        return child;
    }

    function mutate(genome) {
        if (Math.random() > MUTATION_RATE) return genome;
        const mutated = { ...genome };
        const keys = Object.keys(GENOME_RANGES);
        const key = keys[Math.floor(Math.random() * keys.length)];
        mutated[key] = randomValue(GENOME_RANGES[key]);
        return mutated;
    }

    async function evaluatePopulation(population) {
        const results = [];
        let completed = 0;
        const queue = [...population];
        const activeWorkers = [];

        const runWorker = (genome) => {
            return new Promise((resolve, reject) => {
                const worker = new Worker(__filename, { workerData: genome });
                worker.on('message', (res) => resolve({ ...genome, ...res }));
                worker.on('error', reject);
                worker.on('exit', (code) => {
                    if (code !== 0) reject(new Error(`Worker stopped with exit code ${code}`));
                });
            });
        };

        // Batch processing
        while (queue.length > 0 || activeWorkers.length > 0) {
            while (queue.length > 0 && activeWorkers.length < WORKER_COUNT) {
                const genome = queue.shift();
                const p = runWorker(genome).then(res => {
                    results.push(res);
                    completed++;
                    process.stdout.write(`\r   Evaluated: ${completed}/${population.length}`);
                    activeWorkers.splice(activeWorkers.indexOf(p), 1);
                });
                activeWorkers.push(p);
            }
            if (activeWorkers.length > 0) {
                await Promise.race(activeWorkers);
            }
        }
        console.log(""); // Newline
        return results;
    }

    async function runEvolution() {
        console.log(`🧬 Starting Evolutionary Arena (${WORKER_COUNT} Cores)`);
        console.log(`   Population: ${POPULATION_SIZE} | Generations: ${GENERATIONS}\n`);

        let population = Array(POPULATION_SIZE).fill(0).map(createGenome);

        for (let gen = 1; gen <= GENERATIONS; gen++) {
            console.log(`\n🔄 Generation ${gen}/${GENERATIONS}`);

            // 1. Evaluate
            const results = await evaluatePopulation(population);

            // 2. Sort by Fitness (PnL)
            results.sort((a, b) => b.pnl - a.pnl);

            const best = results[0];
            console.log(`   🏆 Gen ${gen} Best: ${best.strategy} | PnL: $${best.pnl.toFixed(2)} | Trades: ${best.trades}`);
            console.log(`      Config: ${JSON.stringify(best)}`);

            // 3. Selection (Elitism)
            const nextGen = results.slice(0, ELITISM_COUNT).map(r => {
                const { pnl, trades, ...genome } = r; // Strip stats
                return genome;
            });

            // 4. Breeding
            while (nextGen.length < POPULATION_SIZE) {
                // Tournament Selection
                const p1 = results[Math.floor(Math.random() * (POPULATION_SIZE / 2))]; // Top 50%
                const p2 = results[Math.floor(Math.random() * (POPULATION_SIZE / 2))];

                let child = crossover(p1, p2);
                child = mutate(child);

                // Strip stats from parents if they leaked
                const { pnl: _, trades: __, ...cleanChild } = child;
                nextGen.push(cleanChild);
            }

            population = nextGen;
        }

        console.log("\n✨ Evolution Complete!");
    }

    runEvolution().catch(console.error);

} else {
    // --- WORKER THREAD ---
    (async () => {
        const genome = workerData;
        try {
            // Map genome to strategy config
            const strategyConfig = {
                ...genome,
                // Ensure required fields for specific strategies
                baseWidth: genome.bbWidth, // Map bbWidth to baseWidth for BB strategy
            };

            const result = await runBot({
                mode: 'BACKTEST',
                strategyName: genome.strategy,
                strategyConfig: strategyConfig,
                silent: true
            });

            parentPort.postMessage({
                pnl: result.pnl,
                trades: result.totalTrades
            });

        } catch (error) {
            // console.error("Worker Error:", error); // Suppress noise
            parentPort.postMessage({ pnl: -9999, trades: 0 }); // Penalty for crash
        }
    })();
}
