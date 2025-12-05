import { parseUnits, encodeFunctionData } from 'viem';

// Compound V3 USDC Market (Arbitrum)
const COMET_ADDRESS = '0xA5EDBDD9646f8dFF606d7448e414884C7d905dCA';

const COMET_ABI = [
    {
        name: 'supply',
        type: 'function',
        inputs: [
            { name: 'asset', type: 'address' },
            { name: 'amount', type: 'uint256' }
        ],
        outputs: []
    },
    {
        name: 'withdraw',
        type: 'function',
        inputs: [
            { name: 'asset', type: 'address' },
            { name: 'amount', type: 'uint256' }
        ],
        outputs: []
    }
];

const ERC20_ABI = [
    {
        name: 'approve',
        type: 'function',
        inputs: [{ name: 'spender', type: 'address' }, { name: 'amount', type: 'uint256' }],
        outputs: [{ name: '', type: 'bool' }]
    }
];

export const supplyCompound = async (client, { tokenAddress, amount, decimals = 18 }) => {
    console.log(`     🍬 Compound: Supplying ${amount} of ${tokenAddress}...`);
    const amountBig = parseUnits(amount.toString(), decimals);

    // 1. Approve
    await client.sendTransaction({
        to: tokenAddress,
        data: encodeFunctionData({
            abi: ERC20_ABI,
            functionName: 'approve',
            args: [COMET_ADDRESS, amountBig]
        })
    });

    // 2. Supply
    const txHash = await client.sendTransaction({
        to: COMET_ADDRESS,
        data: encodeFunctionData({
            abi: COMET_ABI,
            functionName: 'supply',
            args: [tokenAddress, amountBig]
        })
    });
    console.log(`       - Supplied: ${txHash}`);
    return txHash;
};
