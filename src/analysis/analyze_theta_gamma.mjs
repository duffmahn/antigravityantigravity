import { createPublicClient, http } from 'viem';
import { arbitrum } from 'viem/chains';
import fs from 'fs';
import path from 'path';

const RPC_URL = process.env.ARBITRUM_RPC_URL || 'https://arb1.arbitrum.io/rpc';
const POOL_ADDRESS = '0xC6962004f452bE9203591991D15f6b388e09E8D0'; // ETH/USDC 0.05%
const FEE_TIER = 0.0005;

// Pool ABI
const POOL_ABI = [
    {
        name: 'Swap',
        type: 'event',
        inputs: [
            { indexed: true, name: 'sender', type: 'address' },
            { indexed: true, name: 'recipient', type: 'address' },
            { indexed: false, name: 'amount0', type: 'int256' },
            { indexed: false, name: 'amount1', type: 'int256' },
            { indexed: false, name: 'sqrtPriceX96', type: 'uint160' },
            { indexed: false, name: 'liquidity', type: 'uint128' },
            { indexed: false, name: 'tick', type: 'int24' }
        ]
    }
];

// Simple TA implementation
class SimpleTA {
    static calculateRSI(prices, period = 14) {
        if (prices.length < period + 1) return 50;
        let gains = 0, losses = 0;
        for (let i = prices.length - period; i < prices.length; i++) {
            const change = prices[i] - prices[i - 1];
            if (change > 0) gains += change;
            else losses -= change;
        }
        if (losses === 0) return 100;
        const rs = (gains / period) / (losses / period);
        return 100 - (100 / (1 + rs));
    }

    static calculateBB(prices, period = 20, stdDev = 2) {
        if (prices.length < period) return { width: 0 };
        const slice = prices.slice(-period);
        const mean = slice.reduce((a, b) => a + b, 0) / period;
        const variance = slice.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / period;
        const std = Math.sqrt(variance);
        const upper = mean + (std * stdDev);
        const lower = mean - (std * stdDev);
        return { width: (upper - lower) / mean };
    }

    static calculateVolatility(prices) {
        if (prices.length < 2) return 0;
        const returns = [];
        for (let i = 1; i < prices.length; i++) {
            returns.push(Math.log(prices[i] / prices[i - 1]));
        }
        const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
        const variance = returns.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / returns.length;
        return Math.sqrt(variance) * Math.sqrt(365 * 24 * 60); // Annualized (approx)
    }
}

async function collectData() {
    console.log('📊 Collecting Theta/Gamma Data (6 Months)...\n');

    const client = createPublicClient({
        chain: arbitrum,
        transport: http(RPC_URL)
    });

    // Fetch latest block
    const latestBlock = Number(await client.getBlockNumber());
    // 6 months ~ 15.5M seconds. Arbitrum block time ~0.26s.
    // ~60M blocks.
    const BLOCKS_TO_ANALYZE = 60_000_000;
    const CHUNK_SIZE = 10_000; // Reduced to avoid RPC limits (10k logs max)
    const AGGREGATION_INTERVAL = 10_000; // One data point per chunk (approx)

    const startBlock = latestBlock - BLOCKS_TO_ANALYZE;
    console.log(`   Analyzing blocks ${startBlock} to ${latestBlock}`);
    console.log(`   Range: ${BLOCKS_TO_ANALYZE.toLocaleString()} blocks`);
    console.log(`   Chunk Size: ${CHUNK_SIZE.toLocaleString()} blocks`);
    console.log(`   Aggregation: ${AGGREGATION_INTERVAL.toLocaleString()} blocks\n`);

    const intervalData = [];
    let prices = []; // Keep track of prices for TA

    // Initialize progress
    let currentBlock = startBlock;
    let processedBlocks = 0;

    // We need to maintain some state across chunks for the aggregation
    let currentIntervalStart = startBlock;
    let currentIntervalSwaps = [];
    let currentIntervalWhales = [];

    while (currentBlock < latestBlock) {
        const chunkEnd = Math.min(currentBlock + CHUNK_SIZE, latestBlock);

        // Fetch Logs for Chunk
        try {
            const [swapLogs, usdcLogs, wethLogs] = await Promise.all([
                client.getLogs({
                    address: POOL_ADDRESS,
                    event: POOL_ABI[0],
                    fromBlock: BigInt(currentBlock),
                    toBlock: BigInt(chunkEnd - 1)
                }),
                client.getLogs({
                    address: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', // USDC
                    event: [{
                        name: 'Transfer',
                        type: 'event',
                        inputs: [
                            { indexed: true, name: 'from', type: 'address' },
                            { indexed: true, name: 'to', type: 'address' },
                            { indexed: false, name: 'value', type: 'uint256' }
                        ]
                    }][0],
                    fromBlock: BigInt(currentBlock),
                    toBlock: BigInt(chunkEnd - 1),
                    args: { to: POOL_ADDRESS }
                }),
                client.getLogs({
                    address: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1', // WETH
                    event: [{
                        name: 'Transfer',
                        type: 'event',
                        inputs: [
                            { indexed: true, name: 'from', type: 'address' },
                            { indexed: true, name: 'to', type: 'address' },
                            { indexed: false, name: 'value', type: 'uint256' }
                        ]
                    }][0],
                    fromBlock: BigInt(currentBlock),
                    toBlock: BigInt(chunkEnd - 1),
                    args: { to: POOL_ADDRESS }
                })
            ]);

            // Process logs into intervals
            // We iterate through the chunk and distribute logs to intervals
            // Since CHUNK_SIZE might not align perfectly with AGGREGATION_INTERVAL, we handle overlaps

            const allLogs = [
                ...swapLogs.map(l => ({ ...l, type: 'swap' })),
                ...usdcLogs.map(l => ({ ...l, type: 'usdc' })),
                ...wethLogs.map(l => ({ ...l, type: 'weth' }))
            ].sort((a, b) => Number(a.blockNumber) - Number(b.blockNumber));

            let logIndex = 0;

            // Iterate through intervals within this chunk
            while (currentIntervalStart < chunkEnd) {
                const intervalEnd = Math.min(currentIntervalStart + AGGREGATION_INTERVAL, latestBlock);

                // Collect logs for this interval
                while (logIndex < allLogs.length && Number(allLogs[logIndex].blockNumber) < intervalEnd) {
                    const log = allLogs[logIndex];
                    if (log.type === 'swap') currentIntervalSwaps.push(log);
                    else currentIntervalWhales.push(log);
                    logIndex++;
                }

                // If we completed an interval (reached intervalEnd), process it
                if (intervalEnd === currentIntervalStart + AGGREGATION_INTERVAL || intervalEnd === latestBlock) {
                    // --- Process Interval ---

                    // 1. Whales
                    let whaleCount = 0;
                    let whaleVolumeUSD = 0;
                    const currentPrice = prices.length > 0 ? prices[prices.length - 1] : 3200; // Use last known price

                    for (const tx of currentIntervalWhales) {
                        const isUSDC = tx.type === 'usdc';
                        const value = Number(tx.args.value);
                        const normalizedValue = isUSDC ? value / 1e6 : value / 1e18;
                        const usdValue = isUSDC ? normalizedValue : normalizedValue * currentPrice;

                        if (usdValue > 100000) {
                            whaleCount++;
                            whaleVolumeUSD += usdValue;
                        }
                    }

                    // 2. Volume & Fees
                    let volumeUSD = 0;
                    let lastPrice = 0;

                    for (const swap of currentIntervalSwaps) {
                        const { amount1, sqrtPriceX96 } = swap.args;
                        const price = (Number(sqrtPriceX96) / (2 ** 96)) ** 2 * (10 ** 12);
                        volumeUSD += Math.abs(Number(amount1)) / 1e6;
                        lastPrice = price;
                    }

                    if (lastPrice === 0) lastPrice = currentPrice;
                    prices.push(lastPrice);

                    // 3. Indicators
                    const rsi = SimpleTA.calculateRSI(prices);
                    const bb = SimpleTA.calculateBB(prices);
                    const volatility = SimpleTA.calculateVolatility(prices.slice(-20));

                    intervalData.push({
                        block: currentIntervalStart,
                        price: lastPrice,
                        volumeUSD,
                        feesUSD: volumeUSD * FEE_TIER,
                        volatility,
                        rsi,
                        bbWidth: bb.width,
                        whaleCount,
                        whaleVolumeUSD
                    });

                    // Reset for next interval
                    currentIntervalSwaps = [];
                    currentIntervalWhales = [];
                    currentIntervalStart = intervalEnd;
                } else {
                    // Interval continues into next chunk
                    break;
                }
            }

        } catch (e) {
            console.error(`Error fetching chunk ${currentBlock}:`, e.message);
        }

        currentBlock = chunkEnd;
        processedBlocks += CHUNK_SIZE;

        // Save progress every 10 chunks (100k blocks)
        if (processedBlocks % (CHUNK_SIZE * 10) === 0) {
            const jsonPath = path.join(process.cwd(), 'data', 'theta_gamma_analysis.json');
            fs.writeFileSync(jsonPath, JSON.stringify(intervalData, null, 2));
        }

        process.stdout.write(`\r   Progress: ${Math.round((currentBlock - startBlock) / BLOCKS_TO_ANALYZE * 100)}% (${currentBlock.toLocaleString()})`);
    }

    console.log('\n\n✅ Data Collection Complete');

    // Save to CSV
    const csvHeader = 'Block,Price,VolumeUSD,FeesUSD,Volatility,RSI,BBWidth,WhaleCount,WhaleVolumeUSD\n';
    const csvRows = intervalData.map(d =>
        `${d.block},${d.price.toFixed(2)},${d.volumeUSD.toFixed(2)},${d.feesUSD.toFixed(4)},${d.volatility.toFixed(6)},${d.rsi.toFixed(2)},${d.bbWidth.toFixed(6)},${d.whaleCount},${d.whaleVolumeUSD.toFixed(2)}`
    ).join('\n');

    const outputPath = path.join(process.cwd(), 'data', 'theta_gamma_data.csv');
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, csvHeader + csvRows);

    // Final Save to JSON
    const jsonPath = path.join(process.cwd(), 'data', 'theta_gamma_analysis.json');
    fs.writeFileSync(jsonPath, JSON.stringify(intervalData, null, 2));

    console.log(`   Saved dataset to ${outputPath}`);
    console.log(`   Saved JSON to ${jsonPath}`);
}

collectData().catch(console.error);
