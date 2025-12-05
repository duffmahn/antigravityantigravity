import { createPublicClient, http, parseAbi } from 'viem';
import { arbitrum } from 'viem/chains';
import 'dotenv/config';

// Configuration
const RPC_URL = 'http://127.0.0.1:8545'; // Local Fork
const FACTORY_ADDRESS = '0x1F98431c8aD98523631AE4a59f267346ea31F984';
const WETH_ADDRESS = '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1';
const USDC_ADDRESS = '0xaf88d065e77c8cC2239327C5EDb3A432268e5831';

const FACTORY_ABI = parseAbi([
    'function getPool(address tokenA, address tokenB, uint24 fee) external view returns (address pool)'
]);

const POOL_ABI = parseAbi([
    'function slot0() external view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)',
    'function liquidity() external view returns (uint128)'
]);

const client = createPublicClient({
    chain: arbitrum,
    transport: http(RPC_URL)
});

const FEES = [500, 3000, 10000]; // 0.05%, 0.3%, 1%

async function getPoolAddress(fee) {
    return await client.readContract({
        address: FACTORY_ADDRESS,
        abi: FACTORY_ABI,
        functionName: 'getPool',
        args: [WETH_ADDRESS, USDC_ADDRESS, fee]
    });
}

function sqrtPriceX96ToPrice(sqrtPriceX96) {
    const numerator = Number(sqrtPriceX96) ** 2;
    const denominator = 2 ** 192;
    const priceRatio = numerator / denominator;
    // ETH (18 decimals) / USDC (6 decimals)
    // Price is USDC per ETH.
    // Ratio is token1/token0 if token0 is WETH?
    // Wait, getPool(tokenA, tokenB). Token order matters for pool address, but for price?
    // Usually WETH < USDC address, so WETH is token0.
    // If WETH is token0, price is USDC/ETH.
    // Decimals: 10^12 difference.
    return priceRatio * 1e12;
}

async function scout() {
    console.log("🕵️‍♂️ Arbitrage Scout: Initializing...");

    const pools = [];
    for (const fee of FEES) {
        const address = await getPoolAddress(fee);
        if (address !== '0x0000000000000000000000000000000000000000') {
            pools.push({ fee, address });
            console.log(`   Found Pool [${fee / 10000}%]: ${address}`);
        }
    }

    console.log("\n👀 Watching for opportunities (Ctrl+C to stop)...\n");

    setInterval(async () => {
        try {
            const prices = [];
            for (const pool of pools) {
                const slot0 = await client.readContract({
                    address: pool.address,
                    abi: POOL_ABI,
                    functionName: 'slot0'
                });
                const price = sqrtPriceX96ToPrice(slot0[0]);
                prices.push({ ...pool, price });
            }

            // Compare
            // console.clear();
            const timestamp = new Date().toLocaleTimeString();
            console.log(`[${timestamp}] Market Snapshot:`);

            prices.forEach(p => {
                console.log(`   Tier ${p.fee / 10000}%: $${p.price.toFixed(2)}`);
            });

            // Check for Arb
            for (let i = 0; i < prices.length; i++) {
                for (let j = i + 1; j < prices.length; j++) {
                    const p1 = prices[i];
                    const p2 = prices[j];
                    const diff = Math.abs(p1.price - p2.price);
                    const diffPercent = (diff / p1.price) * 100;

                    // Simple Fee Threshold (Sum of fees)
                    // e.g. 0.05% + 0.3% = 0.35% breakeven (ignoring gas)
                    const feeBreakeven = (p1.fee + p2.fee) / 10000;

                    if (diffPercent > feeBreakeven) {
                        console.log(`   🚨 ARB OPPORTUNITY! ${p1.fee / 10000}% vs ${p2.fee / 10000}%`);
                        console.log(`      Spread: ${diffPercent.toFixed(4)}% (Threshold: ${feeBreakeven}%)`);
                        console.log(`      Profit Potential: $${diff.toFixed(2)} per ETH`);
                    }
                }
            }
            console.log('-----------------------------------');

        } catch (e) {
            console.error("Error checking prices:", e.message);
        }
    }, 5000); // Check every 5 seconds
}

scout();
