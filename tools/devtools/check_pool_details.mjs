import { createPublicClient, http, parseAbi } from 'viem';
import { sepolia } from 'viem/chains';

const POOL_ADDRESS = '0x3289680dd4d6c10bb19b899729cda5eef58aeff1';

const client = createPublicClient({
    chain: sepolia,
    transport: http('https://ethereum-sepolia-rpc.publicnode.com')
});

const ERC20_ABI = parseAbi([
    'function decimals() view returns (uint8)',
    'function symbol() view returns (string)',
    'function name() view returns (string)'
]);

const POOL_ABI = parseAbi([
    'function token0() view returns (address)',
    'function token1() view returns (address)',
    'function slot0() view returns (uint160, int24, uint16, uint16, uint16, uint8, bool)',
    'function fee() view returns (uint24)'
]);

async function main() {
    console.log(`Checking Pool: ${POOL_ADDRESS}`);

    const [token0, token1, slot0, fee] = await Promise.all([
        client.readContract({ address: POOL_ADDRESS, abi: POOL_ABI, functionName: 'token0' }),
        client.readContract({ address: POOL_ADDRESS, abi: POOL_ABI, functionName: 'token1' }),
        client.readContract({ address: POOL_ADDRESS, abi: POOL_ABI, functionName: 'slot0' }),
        client.readContract({ address: POOL_ADDRESS, abi: POOL_ABI, functionName: 'fee' })
    ]);

    console.log(`Token0: ${token0}`);
    console.log(`Token1: ${token1}`);
    console.log(`Fee: ${fee}`);
    console.log(`Slot0:`, slot0);

    const [d0, s0, n0] = await Promise.all([
        client.readContract({ address: token0, abi: ERC20_ABI, functionName: 'decimals' }),
        client.readContract({ address: token0, abi: ERC20_ABI, functionName: 'symbol' }),
        client.readContract({ address: token0, abi: ERC20_ABI, functionName: 'name' })
    ]);

    const [d1, s1, n1] = await Promise.all([
        client.readContract({ address: token1, abi: ERC20_ABI, functionName: 'decimals' }),
        client.readContract({ address: token1, abi: ERC20_ABI, functionName: 'symbol' }),
        client.readContract({ address: token1, abi: ERC20_ABI, functionName: 'name' })
    ]);

    console.log(`\nToken 0: ${s0} (${n0}) - Decimals: ${d0}`);
    console.log(`Token 1: ${s1} (${n1}) - Decimals: ${d1}`);

    const sqrtPriceX96 = Number(slot0[0]);
    const priceRaw = (sqrtPriceX96 / (2 ** 96)) ** 2;

    console.log(`\nRaw Price (Token1/Token0): ${priceRaw}`);

    // Adjusted Price
    const decimalsDiff = d1 - d0; // or d0 - d1?
    // Price = Raw * 10^(dec0 - dec1) if we want Token1 per Token0?
    // Usually Price = (amount1 / 10^d1) / (amount0 / 10^d0)
    // = (amount1 / amount0) * (10^d0 / 10^d1)
    // = Raw * 10^(d0 - d1)

    const priceAdjusted = priceRaw * (10 ** (d0 - d1));
    console.log(`Adjusted Price (1 ${s0} = X ${s1}): ${priceAdjusted}`);

    const priceInverse = 1 / priceAdjusted;
    console.log(`Inverse Price (1 ${s1} = X ${s0}): ${priceInverse}`);
}

main().catch(console.error);
