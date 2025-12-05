import { createPublicClient, http, encodeAbiParameters, parseAbiParameters, keccak256, encodePacked, getAddress } from 'viem';
import { sepolia } from 'viem/chains';

// DAI on Sepolia (Common)
const DAI_ADDRESS = '0x68194a729C2450ad26072b3D33ADaCbcef39D574';
const WETH_ADDRESS = '0x7b79995e5f793A07Bc00c21412e50Ecae098E7f9'; // Common WETH
const FACTORY_ADDRESS = '0x0227628f3F023bb0B980b67D528571c95c6DaC1c';

const client = createPublicClient({
    chain: sepolia,
    transport: http('https://ethereum-sepolia-rpc.publicnode.com')
});

async function getPoolAddress(tokenA, tokenB, fee) {
    const [token0, token1] = tokenA.toLowerCase() < tokenB.toLowerCase() ? [tokenA, tokenB] : [tokenB, tokenA];
    const salt = keccak256(encodeAbiParameters(parseAbiParameters('address, address, uint24'), [token0, token1, fee]));
    const packed = encodePacked(['bytes1', 'address', 'bytes32', 'bytes32'], ['0xff', FACTORY_ADDRESS, salt, '0xe34f199b19b2b4f47f68442619d555527d244f78a3297ea89325f843f87b8b54']);
    return getAddress(`0x${keccak256(packed).slice(26)}`);
}

async function checkPool(poolAddress) {
    const bytecode = await client.getBytecode({ address: poolAddress });
    if (!bytecode) return null;
    try {
        const slot0 = await client.readContract({
            address: poolAddress,
            abi: [{ name: 'slot0', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint160' }, { type: 'int24' }, { type: 'uint16' }, { type: 'uint16' }, { type: 'uint16' }, { type: 'uint8' }, { type: 'bool' }] }],
            functionName: 'slot0'
        });
        return slot0;
    } catch (e) { return null; }
}

async function main() {
    console.log(`Checking DAI/WETH Pools...`);
    const fees = [500, 3000, 10000];
    for (const fee of fees) {
        const address = await getPoolAddress(DAI_ADDRESS, WETH_ADDRESS, fee);
        const slot0 = await checkPool(address);
        if (slot0) {
            const sqrtPriceX96 = Number(slot0[0]);
            // DAI (18) / WETH (18). No decimal adjustment needed if Token0=DAI.
            // 0x68... < 0x7b... so Token0 is DAI.
            // Price = WETH/DAI (how many WETH for 1 DAI?) -> usually small number.
            // We want DAI/WETH (Price of ETH in DAI).
            // Price = 1 / RawPrice.
            const rawPrice = (sqrtPriceX96 / (2 ** 96)) ** 2;
            const price = 1 / rawPrice;
            console.log(`✅ Fee ${fee}: $${price.toFixed(2)} (Addr: ${address})`);
        } else {
            console.log(`❌ Fee ${fee}: Not initialized`);
        }
    }
}

main().catch(console.error);
