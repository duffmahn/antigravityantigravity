import { createPublicClient, http, getContract, encodeAbiParameters, parseAbiParameters, keccak256, encodePacked } from 'viem';
import { sepolia } from 'viem/chains';

const RPC_URL = 'https://ethereum-sepolia-rpc.publicnode.com';

const client = createPublicClient({
    chain: sepolia,
    transport: http(RPC_URL)
});

// Canonical V3 Factory
const FACTORY_ADDRESS = '0x1F98431c8aD98523631AE4a59f267346ea31F984';
const POOL_INIT_CODE_HASH = '0xe34f199b19b2b4f47f68442619d555527d244f78a3297ea89325f843f87b8b54';

// Tokens
const TOKENS = {
    USDC: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',
    WETH_A: '0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14',
    WETH_B: '0x7b79995e5f793A07Bc00c21412e50Ecae098E7f9', // Alternative WETH
    DAI: '0x68194a729C2450ad26072b3D33ADaCbcef39D574',
    UNI: '0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984',
    LINK: '0x779877A7B0D9E8603169DdbD7836e478b4624789'
};

const PAIRS = [
    { name: 'USDC/WETH_A', t0: TOKENS.USDC, t1: TOKENS.WETH_A },
    { name: 'USDC/WETH_B', t0: TOKENS.USDC, t1: TOKENS.WETH_B },
    { name: 'DAI/WETH_A', t0: TOKENS.DAI, t1: TOKENS.WETH_A },
    { name: 'UNI/WETH_A', t0: TOKENS.UNI, t1: TOKENS.WETH_A },
    { name: 'LINK/WETH_A', t0: TOKENS.LINK, t1: TOKENS.WETH_A }
];

function computePoolAddress(factory, tokenA, tokenB, fee) {
    const [token0, token1] = tokenA.toLowerCase() < tokenB.toLowerCase() ? [tokenA, tokenB] : [tokenB, tokenA];

    const encoded = encodeAbiParameters(
        parseAbiParameters('address, address, uint24'),
        [token0, token1, fee]
    );

    const salt = keccak256(encoded);

    const packed = encodePacked(
        ['bytes1', 'address', 'bytes32', 'bytes32'],
        ['0xff', factory, salt, POOL_INIT_CODE_HASH]
    );

    const hash = keccak256(packed);
    return '0x' + hash.slice(26);
}

async function main() {
    console.log("🔍 Verifying Factory Existence...");

    // Correct Sepolia Factory
    const factories = ['0x0227628f3F023bb0B980b67D528571c95c6DaC1c'];

    let activeFactory = null;

    for (const f of factories) {
        const code = await client.getBytecode({ address: f });
        if (code) {
            console.log(`✅ Factory Found at: ${f}`);
            activeFactory = f;
            break;
        } else {
            console.log(`❌ No Factory at: ${f}`);
        }
    }

    if (!activeFactory) {
        console.log("❌ No Uniswap V3 Factory found on Sepolia.");
        return;
    }

    console.log(`\n🔍 Searching for Active Pools using Factory: ${activeFactory}...`);

    const fees = [500, 3000, 10000];

    for (const pair of PAIRS) {
        console.log(`\n--- Checking Pair: ${pair.name} ---`);
        for (const fee of fees) {
            const address = computePoolAddress(activeFactory, pair.t0, pair.t1, fee);
            // console.log(`   Fee: ${fee} -> ${address}`);

            const code = await client.getBytecode({ address });

            if (code) {
                console.log(`   ✅ CODE FOUND! Fee: ${fee}`);

                // Check if initialized (slot0)
                try {
                    const slot0 = await client.readContract({
                        address,
                        abi: [{
                            inputs: [],
                            name: 'slot0',
                            outputs: [
                                { name: 'sqrtPriceX96', type: 'uint160' },
                                { name: 'tick', type: 'int24' },
                                { name: 'observationIndex', type: 'uint16' },
                                { name: 'observationCardinality', type: 'uint16' },
                                { name: 'observationCardinalityNext', type: 'uint16' },
                                { name: 'feeProtocol', type: 'uint8' },
                                { name: 'unlocked', type: 'bool' }
                            ],
                            stateMutability: 'view',
                            type: 'function'
                        }],
                        functionName: 'slot0'
                    });

                    if (slot0[0] > 0n) {
                        console.log(`   🚀 POOL IS INITIALIZED! SqrtPrice: ${slot0[0]}`);
                        console.log(`   🎯 USE THIS ADDRESS: ${address}`);
                        return; // Stop on first match
                    } else {
                        console.log(`   ⚠️  Pool exists but SqrtPrice is 0 (Not Initialized).`);
                    }
                } catch (e) {
                    console.log(`   ⚠️  Failed to read slot0: ${e.message}`);
                }
            }
        }
    }
    console.log("\n❌ No active initialized pools found.");
}

main();
