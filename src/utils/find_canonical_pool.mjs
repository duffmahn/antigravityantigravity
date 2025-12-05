import { createPublicClient, http, encodeAbiParameters, parseAbiParameters, keccak256, encodePacked, getAddress } from 'viem';
import { sepolia } from 'viem/chains';

// Canonical Sepolia Tokens
const USDC_ADDRESS = '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238';
const WETH_ADDRESS = '0x7b79995e5f793A07Bc00c21412e50Ecae098E7f9'; // The "Common" WETH

const FACTORY_ADDRESS = '0x0227628f3F023bb0B980b67D528571c95c6DaC1c'; // Uniswap V3 Factory (Sepolia)

const client = createPublicClient({
    chain: sepolia,
    transport: http('https://ethereum-sepolia-rpc.publicnode.com')
});

async function getPoolAddress(tokenA, tokenB, fee) {
    const [token0, token1] = tokenA.toLowerCase() < tokenB.toLowerCase() ? [tokenA, tokenB] : [tokenB, tokenA];

    const salt = keccak256(encodeAbiParameters(
        parseAbiParameters('address, address, uint24'),
        [token0, token1, fee]
    ));

    const POOL_INIT_CODE_HASH = '0xe34f199b19b2b4f47f68442619d555527d244f78a3297ea89325f843f87b8b54'; // V3 Init Code Hash

    const packed = encodePacked(
        ['bytes1', 'address', 'bytes32', 'bytes32'],
        ['0xff', FACTORY_ADDRESS, salt, POOL_INIT_CODE_HASH]
    );

    const poolAddress = `0x${keccak256(packed).slice(26)}`;
    return getAddress(poolAddress);
}

async function checkPool(poolAddress) {
    const bytecode = await client.getBytecode({ address: poolAddress });
    if (!bytecode) return null;

    try {
        const slot0 = await client.readContract({
            address: poolAddress,
            abi: [{
                name: 'slot0',
                type: 'function',
                stateMutability: 'view',
                inputs: [],
                outputs: [{ type: 'uint160' }, { type: 'int24' }, { type: 'uint16' }, { type: 'uint16' }, { type: 'uint16' }, { type: 'uint8' }, { type: 'bool' }]
            }],
            functionName: 'slot0'
        });
        return slot0;
    } catch (e) {
        return null;
    }
}

async function main() {
    console.log(`Searching for pools with:`);
    console.log(`USDC: ${USDC_ADDRESS}`);
    console.log(`WETH: ${WETH_ADDRESS}`);

    const fees = [500, 3000, 10000];

    for (const fee of fees) {
        const address = await getPoolAddress(USDC_ADDRESS, WETH_ADDRESS, fee);
        console.log(`\nChecking Fee Tier: ${fee} -> ${address}`);

        const slot0 = await checkPool(address);
        if (slot0) {
            const sqrtPriceX96 = Number(slot0[0]);
            console.log(`✅ Pool Found! Active.`);
            console.log(`   sqrtPriceX96: ${sqrtPriceX96}`);

            // Calculate Price
            // Token0 = USDC (Address starts with 0x1c...)
            // Token1 = WETH (Address starts with 0x7b...)
            // Wait, 0x1c < 0x7b, so Token0 IS USDC.
            // PriceRaw = Token1/Token0 (WETH/USDC)
            // RealPrice (USDC/ETH) = (1/Raw) * 10^12

            const rawPrice = (sqrtPriceX96 / (2 ** 96)) ** 2;
            const price = (1 / rawPrice) * (10 ** 12);

            console.log(`   Price (USDC/ETH): $${price.toFixed(2)}`);
        } else {
            console.log(`❌ Pool Not Initialized`);
        }
    }
}

main().catch(console.error);
