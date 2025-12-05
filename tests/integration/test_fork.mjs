import { createPublicClient, http, formatUnits } from 'viem';
import { arbitrum } from 'viem/chains';

// ETH/USDC Pool on Arbitrum (0.05% fee tier)
const POOL_ADDRESS = '0xC6962004f452bE9203591991D15f6b388e09E8D0';
const FORK_RPC = 'http://localhost:8545';

// Uniswap V3 Pool ABI (minimal)
const POOL_ABI = [
    {
        name: 'slot0',
        type: 'function',
        stateMutability: 'view',
        inputs: [],
        outputs: [
            { name: 'sqrtPriceX96', type: 'uint160' },
            { name: 'tick', type: 'int24' },
            { name: 'observationIndex', type: 'uint16' },
            { name: 'observationCardinality', type: 'uint16' },
            { name: 'observationCardinalityNext', type: 'uint16' },
            { name: 'feeProtocol', type: 'uint8' },
            { name: 'unlocked', type: 'bool' }
        ]
    },
    {
        name: 'liquidity',
        type: 'function',
        stateMutability: 'view',
        inputs: [],
        outputs: [{ name: '', type: 'uint128' }]
    }
];

async function testFork() {
    console.log('🧪 Testing Mainnet Fork Connection...\n');

    const client = createPublicClient({
        chain: arbitrum,
        transport: http(FORK_RPC)
    });

    try {
        // Get chain ID
        const chainId = await client.getChainId();
        console.log(`✅ Connected to chain ID: ${chainId}`);

        // Get latest block
        const block = await client.getBlockNumber();
        console.log(`✅ Latest block: ${block}`);

        // Get pool state
        const slot0 = await client.readContract({
            address: POOL_ADDRESS,
            abi: POOL_ABI,
            functionName: 'slot0'
        });

        const liquidity = await client.readContract({
            address: POOL_ADDRESS,
            abi: POOL_ABI,
            functionName: 'liquidity'
        });

        // Calculate price from sqrtPriceX96
        const sqrtPriceX96 = slot0[0];
        const price = (Number(sqrtPriceX96) / (2 ** 96)) ** 2 * (10 ** 12);

        console.log(`\n📊 ETH/USDC Pool State:`);
        console.log(`   Price: $${price.toFixed(2)}`);
        console.log(`   Tick: ${slot0[1]}`);
        console.log(`   Liquidity: ${liquidity.toString()}`);
        console.log(`\n✅ Fork is working! Ready to test bot strategies.\n`);

    } catch (e) {
        console.error('❌ Fork test failed:', e.message);
        console.log('\n💡 Make sure Anvil is running: ./scripts/fork_mainnet.sh\n');
    }
}

testFork().catch(console.error);
