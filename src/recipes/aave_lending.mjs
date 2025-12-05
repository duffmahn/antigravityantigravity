import { parseUnits, encodeFunctionData } from 'viem';

// Aave V3 Pool Address (Arbitrum)
const AAVE_POOL = '0x794a61358D6845594F94dc1DB02A252b5b4814aD';

// ABIs (Minimal)
const POOL_ABI = [
    {
        name: 'supply',
        type: 'function',
        inputs: [
            { name: 'asset', type: 'address' },
            { name: 'amount', type: 'uint256' },
            { name: 'onBehalfOf', type: 'address' },
            { name: 'referralCode', type: 'uint16' }
        ],
        outputs: []
    },
    {
        name: 'borrow',
        type: 'function',
        inputs: [
            { name: 'asset', type: 'address' },
            { name: 'amount', type: 'uint256' },
            { name: 'interestRateMode', type: 'uint256' }, // 1 = Stable, 2 = Variable
            { name: 'referralCode', type: 'uint16' },
            { name: 'onBehalfOf', type: 'address' }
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

export const supplyAave = async (client, { tokenAddress, amount, decimals = 18 }) => {
    console.log(`     🏦 Aave: Supplying ${amount} of ${tokenAddress}...`);
    const account = client.account;
    const amountBig = parseUnits(amount.toString(), decimals);

    // 1. Approve
    const approveHash = await client.sendTransaction({
        to: tokenAddress,
        data: encodeFunctionData({
            abi: ERC20_ABI,
            functionName: 'approve',
            args: [AAVE_POOL, amountBig]
        })
    });
    console.log(`       - Approved: ${approveHash}`);

    // 2. Supply
    const supplyHash = await client.sendTransaction({
        to: AAVE_POOL,
        data: encodeFunctionData({
            abi: POOL_ABI,
            functionName: 'supply',
            args: [tokenAddress, amountBig, account.address, 0]
        })
    });
    console.log(`       - Supplied: ${supplyHash}`);
    return supplyHash;
};

export const borrowAave = async (client, { tokenAddress, amount, decimals = 18 }) => {
    console.log(`     💸 Aave: Borrowing ${amount} of ${tokenAddress}...`);
    const account = client.account;
    const amountBig = parseUnits(amount.toString(), decimals);

    // Borrow (Variable Rate = 2)
    const borrowHash = await client.sendTransaction({
        to: AAVE_POOL,
        data: encodeFunctionData({
            abi: POOL_ABI,
            functionName: 'borrow',
            args: [tokenAddress, amountBig, 2, 0, account.address]
        })
    });
    console.log(`       - Borrowed: ${borrowHash}`);
    return borrowHash;
};
