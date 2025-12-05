import { runBot } from './rebalance_bot.mjs';
import { createPublicClient, http } from 'viem';
import { arbitrum } from 'viem/chains';

const FORK_RPC = 'http://localhost:8545';
const POOL_ADDRESS = '0xC6962004f452bE9203591991D15f6b388e09E8D0';

// Pool ABI
const POOL_ABI = [{
    name: 'slot0',
    type: 'function',
    stateMutability: 'view',
    inputs: [],
    outputs: [
        { name: 'sqrtPriceX96', type: 'uint160' },
        { name: 'tick', type: 'int24' }
    ]
}];

async function testSmartStrategy() {
    console.log('🧠 Testing Smart Strategy (Theta/Gamma Optimized)...\n');

    const client = createPublicClient({
        chain: arbitrum,
        transport: http(FORK_RPC)
    });

    // Get current pool state
    try {
        const slot0 = await client.readContract({
            address: POOL_ADDRESS,
            abi: POOL_ABI,
            functionName: 'slot0'
        });

        const sqrtPriceX96 = slot0[0];
        const currentPrice = (Number(sqrtPriceX96) / (2 ** 96)) ** 2 * (10 ** 12);
        const currentTick = slot0[1];

        console.log(`📊 Current Pool State:`);
        console.log(`   Price: $${currentPrice.toFixed(2)}`);
        console.log(`   Tick: ${currentTick}\n`);
    } catch (e) {
        console.log('⚠️  Could not fetch live pool state (Fork might be down), proceeding with backtest...\n');
    }

    // Run bot in BACKTEST mode with VolatilityAdaptiveStrategy
    console.log('🔄 Running bot with VolatilityAdaptiveStrategy...\n');
    
    await runBot({
        mode: 'BACKTEST',
        strategyName: 'VolatilityAdaptive',
        strategyConfig: {
            minWidth: 0.05, // 5% (Aggressive)
            maxWidth: 0.20, // 20% (Defensive)
            volatilityMultiplier: 1.5
        }
    });

    console.log('\n✅ Smart Strategy Test Complete!');
}

testSmartStrategy().catch(console.error);
