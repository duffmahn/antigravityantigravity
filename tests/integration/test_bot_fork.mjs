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

async function testBotOnFork() {
    console.log('🤖 Testing Bot on Mainnet Fork...\n');

    const client = createPublicClient({
        chain: arbitrum,
        transport: http(FORK_RPC)
    });

    // Get current pool state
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

    // Run bot in configured mode
    const MODE = process.env.MODE || 'LIVE'; // 'BACKTEST', 'LIVE', 'SIMULATION'
    const STRATEGY = process.env.STRATEGY || 'QuartersTheory';

    console.log(`🔄 Running bot in ${MODE} mode with ${STRATEGY} strategy...\\n`);

    await runBot({
        mode: MODE,
        strategy: STRATEGY,
        config: {
            quarterSize: 250,
            poolAddress: POOL_ADDRESS
        }
    });

    console.log('\n✅ Bot test complete!');
    console.log('\n💡 Next: Integrate live fork queries for real-time trading simulation');
}

testBotOnFork().catch(console.error);
