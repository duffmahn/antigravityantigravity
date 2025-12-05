import { createPublicClient, http, parseAbi } from 'viem';
import { arbitrum } from 'viem/chains';
import 'dotenv/config';

// Configuration
const RPC_URL = 'http://127.0.0.1:8545'; // Local Fork
const FACTORY_ADDRESS = '0x1F98431c8aD98523631AE4a59f267346ea31F984';

const TOKENS = {
    WETH: { address: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1', decimals: 18 },
    USDC: { address: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', decimals: 6 },
    WBTC: { address: '0x2f2a2543B76A4166549F7aaB2e75Bef0aefC5B0f', decimals: 8 }
};

const FACTORY_ABI = parseAbi([
    'function getPool(address tokenA, address tokenB, uint24 fee) external view returns (address pool)'
]);

const POOL_ABI = parseAbi([
    'function slot0() external view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)',
    'function token0() external view returns (address)',
    'function token1() external view returns (address)'
]);

const client = createPublicClient({
    chain: arbitrum,
    transport: http(RPC_URL)
});

// We'll use 0.05% fee tier for high volume pairs usually, but let's check 0.3% too if needed.
// For now, hardcode 500 (0.05%) for WETH/USDC and WBTC/USDC, maybe 500 or 3000 for WETH/WBTC.
// Let's scout 500 first.
const FEE = 500;

async function getPoolInfo(tokenA, tokenB) {
    const address = await client.readContract({
        address: FACTORY_ADDRESS,
        abi: FACTORY_ABI,
        functionName: 'getPool',
        args: [tokenA.address, tokenB.address, FEE]
    });

    if (address === '0x0000000000000000000000000000000000000000') return null;

    const token0 = await client.readContract({ address, abi: POOL_ABI, functionName: 'token0' });
    const token1 = await client.readContract({ address, abi: POOL_ABI, functionName: 'token1' });

    return { address, token0, token1, tokenA, tokenB };
}

function calculatePrice(sqrtPriceX96, poolInfo) {
    const numerator = Number(sqrtPriceX96) ** 2;
    const denominator = 2 ** 192;
    let price = numerator / denominator;

    // Price is always token1 / token0
    // We need to adjust for decimals

    // Identify which is which
    const isTokenA0 = poolInfo.token0.toLowerCase() === poolInfo.tokenA.address.toLowerCase();
    const token0Decimals = isTokenA0 ? poolInfo.tokenA.decimals : poolInfo.tokenB.decimals;
    const token1Decimals = isTokenA0 ? poolInfo.tokenB.decimals : poolInfo.tokenA.decimals;

    const decimalDiff = token1Decimals - token0Decimals;
    const adjustment = 10 ** decimalDiff;

    // Adjusted Price = (token1 / token0) * (10^decimals0 / 10^decimals1) ? 
    // No. 
    // Raw Price = (Amount1 / Amount0)
    // Real Price = (Raw Price) * (10^Decimals0 / 10^Decimals1)

    // Example: ETH (18) / USDC (6). WETH is token0 usually? No, addresses.
    // WETH: 0x82...
    // USDC: 0xaf...
    // 0x82 < 0xaf. So WETH is token0.
    // Price = USDC / WETH.
    // Decimals0 (ETH) = 18. Decimals1 (USDC) = 6.
    // Adjustment = 10^18 / 10^6 = 10^12.
    // So Real Price = Raw * 1e12.

    const realPrice = price * (10 ** (token0Decimals - token1Decimals));

    // If we want Price of TokenA in terms of TokenB:
    // If TokenA is Token0, RealPrice is TokenB/TokenA. Correct.
    // If TokenA is Token1, RealPrice is TokenA/TokenB. We need to invert.

    if (!isTokenA0) {
        return 1 / realPrice;
    }
    return realPrice;
}

async function scout() {
    console.log("📐 Triangular Scout: Initializing...");

    // 1. WETH/USDC
    const poolEthUsd = await getPoolInfo(TOKENS.WETH, TOKENS.USDC);
    // 2. WBTC/USDC
    const poolBtcUsd = await getPoolInfo(TOKENS.WBTC, TOKENS.USDC);
    // 3. WETH/WBTC
    const poolEthBtc = await getPoolInfo(TOKENS.WETH, TOKENS.WBTC);

    if (!poolEthUsd || !poolBtcUsd || !poolEthBtc) {
        console.error("❌ Could not find all pools. Check fees.");
        return;
    }

    console.log(`   Pool WETH/USDC: ${poolEthUsd.address}`);
    console.log(`   Pool WBTC/USDC: ${poolBtcUsd.address}`);
    console.log(`   Pool WETH/WBTC: ${poolEthBtc.address}`);

    console.log("\n👀 Watching for cycles (Ctrl+C to stop)...\n");

    setInterval(async () => {
        try {
            // Fetch Prices
            const [slot0EthUsd, slot0BtcUsd, slot0EthBtc] = await Promise.all([
                client.readContract({ address: poolEthUsd.address, abi: POOL_ABI, functionName: 'slot0' }),
                client.readContract({ address: poolBtcUsd.address, abi: POOL_ABI, functionName: 'slot0' }),
                client.readContract({ address: poolEthBtc.address, abi: POOL_ABI, functionName: 'slot0' })
            ]);

            // Calculate Prices (A in terms of B)
            const pEthUsd = calculatePrice(slot0EthUsd[0], poolEthUsd); // Price of ETH in USDC
            const pBtcUsd = calculatePrice(slot0BtcUsd[0], poolBtcUsd); // Price of BTC in USDC
            const pEthBtc = calculatePrice(slot0EthBtc[0], poolEthBtc); // Price of ETH in WBTC

            // Triangular Calculation
            // Path 1: Direct ETH -> USDC = pEthUsd
            // Path 2: ETH -> WBTC -> USDC = pEthBtc * pBtcUsd

            const pImplied = pEthBtc * pBtcUsd;
            const diff = Math.abs(pEthUsd - pImplied);
            const diffPercent = (diff / pEthUsd) * 100;

            const timestamp = new Date().toLocaleTimeString();
            console.log(`[${timestamp}] Triangle Snapshot:`);
            console.log(`   ETH/USD (Direct):  $${pEthUsd.toFixed(2)}`);
            console.log(`   ETH/USD (via BTC): $${pImplied.toFixed(2)}`);
            console.log(`   ETH/BTC (Bridge):  ${pEthBtc.toFixed(5)}`);
            console.log(`   BTC/USD (Ref):     $${pBtcUsd.toFixed(2)}`);

            // Fees: 3 swaps * 0.05% = 0.15%.
            const feeThreshold = 0.15;

            if (diffPercent > feeThreshold) {
                console.log(`   🚨 ARB OPPORTUNITY! Spread: ${diffPercent.toFixed(4)}%`);
                console.log(`      Profit: $${diff.toFixed(2)} per ETH`);
            } else {
                console.log(`      Spread: ${diffPercent.toFixed(4)}% (Threshold: ${feeThreshold}%)`);
            }
            console.log('-----------------------------------');

        } catch (e) {
            console.error("Error checking prices:", e.message);
        }
    }, 5000);
}

scout();
