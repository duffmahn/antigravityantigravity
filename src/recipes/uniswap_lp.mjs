import { parseUnits, encodeFunctionData } from 'viem';

// Uniswap V3 NonfungiblePositionManager (Arbitrum)
const NPM_ADDRESS = '0xC36442b4a4522E871399CD717aBDD847Ab11FE88';
// Uniswap V3 SwapRouter (Arbitrum)
const ROUTER_ADDRESS = '0xE592427A0AEce92De3Edee1F18E0157C05861564';

const NPM_ABI = [
    {
        name: 'mint',
        type: 'function',
        inputs: [
            {
                components: [
                    { name: 'token0', type: 'address' },
                    { name: 'token1', type: 'address' },
                    { name: 'fee', type: 'uint24' },
                    { name: 'tickLower', type: 'int24' },
                    { name: 'tickUpper', type: 'int24' },
                    { name: 'amount0Desired', type: 'uint256' },
                    { name: 'amount1Desired', type: 'uint256' },
                    { name: 'amount0Min', type: 'uint256' },
                    { name: 'amount1Min', type: 'uint256' },
                    { name: 'recipient', type: 'address' },
                    { name: 'deadline', type: 'uint256' }
                ],
                name: 'params',
                type: 'tuple'
            }
        ],
        outputs: [
            { name: 'tokenId', type: 'uint256' },
            { name: 'liquidity', type: 'uint128' },
            { name: 'amount0', type: 'uint256' },
            { name: 'amount1', type: 'uint256' }
        ]
    },
    {
        name: 'decreaseLiquidity',
        type: 'function',
        inputs: [
            {
                components: [
                    { name: 'tokenId', type: 'uint256' },
                    { name: 'liquidity', type: 'uint128' },
                    { name: 'amount0Min', type: 'uint256' },
                    { name: 'amount1Min', type: 'uint256' },
                    { name: 'deadline', type: 'uint256' }
                ],
                name: 'params',
                type: 'tuple'
            }
        ],
        outputs: [
            { name: 'amount0', type: 'uint256' },
            { name: 'amount1', type: 'uint256' }
        ]
    },
    {
        name: 'collect',
        type: 'function',
        inputs: [
            {
                components: [
                    { name: 'tokenId', type: 'uint256' },
                    { name: 'recipient', type: 'address' },
                    { name: 'amount0Max', type: 'uint128' },
                    { name: 'amount1Max', type: 'uint128' }
                ],
                name: 'params',
                type: 'tuple'
            }
        ],
        outputs: [
            { name: 'amount0', type: 'uint256' },
            { name: 'amount1', type: 'uint256' }
        ]
    }
];

const ROUTER_ABI = [
    {
        name: 'exactInputSingle',
        type: 'function',
        inputs: [
            {
                components: [
                    { name: 'tokenIn', type: 'address' },
                    { name: 'tokenOut', type: 'address' },
                    { name: 'fee', type: 'uint24' },
                    { name: 'recipient', type: 'address' },
                    { name: 'deadline', type: 'uint256' },
                    { name: 'amountIn', type: 'uint256' },
                    { name: 'amountOutMinimum', type: 'uint256' },
                    { name: 'sqrtPriceLimitX96', type: 'uint160' }
                ],
                name: 'params',
                type: 'tuple'
            }
        ],
        outputs: [{ name: 'amountOut', type: 'uint256' }]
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

/**
 * Add liquidity to Uniswap V3 pool (Mint new position)
 */
export const addLiquidityUniswap = async (client, { token0, token1, amount0, amount1, fee = 3000, tickLower, tickUpper }) => {
    console.log(`     🦄 Uniswap: Adding Liquidity (${amount0} / ${amount1})...`);
    const account = client.account;
    const amount0Big = parseUnits(amount0.toString(), 18); // Assume 18 decimals for simplicity
    const amount1Big = parseUnits(amount1.toString(), 18);

    // 1. Approve Token 0
    await client.sendTransaction({
        to: token0,
        data: encodeFunctionData({ abi: ERC20_ABI, functionName: 'approve', args: [NPM_ADDRESS, amount0Big] })
    });

    // 2. Approve Token 1
    await client.sendTransaction({
        to: token1,
        data: encodeFunctionData({ abi: ERC20_ABI, functionName: 'approve', args: [NPM_ADDRESS, amount1Big] })
    });

    // 3. Mint Position
    // Use provided ticks or default to Full Range (-887220, 887220)
    const lower = tickLower !== undefined ? tickLower : -887220;
    const upper = tickUpper !== undefined ? tickUpper : 887220;

    const mintHash = await client.sendTransaction({
        to: NPM_ADDRESS,
        data: encodeFunctionData({
            abi: NPM_ABI,
            functionName: 'mint',
            args: [{
                token0: token0,
                token1: token1,
                fee: fee,
                tickLower: lower,
                tickUpper: upper,
                amount0Desired: amount0Big,
                amount1Desired: amount1Big,
                amount0Min: 0n, // Slippage 100% for demo
                amount1Min: 0n,
                recipient: account.address,
                deadline: BigInt(Math.floor(Date.now() / 1000) + 600)
            }]
        })
    });
    console.log(`       - Minted: ${mintHash}`);
    return mintHash;
};

/**
 * Remove liquidity from Uniswap V3 pool (Decrease + Collect)
 */
export const removeLiquidityUniswap = async (client, { tokenId, liquidity, amount0Min = 0n, amount1Min = 0n }) => {
    console.log(`     🦄 Uniswap: Removing Liquidity (TokenID: ${tokenId})...`);

    // 1. Decrease Liquidity
    const decreaseHash = await client.sendTransaction({
        to: NPM_ADDRESS,
        data: encodeFunctionData({
            abi: NPM_ABI,
            functionName: 'decreaseLiquidity',
            args: [{
                tokenId: BigInt(tokenId),
                liquidity: BigInt(liquidity),
                amount0Min: BigInt(amount0Min),
                amount1Min: BigInt(amount1Min),
                deadline: BigInt(Math.floor(Date.now() / 1000) + 600)
            }]
        })
    });
    console.log(`       - Decreased: ${decreaseHash}`);

    // 2. Collect Tokens (Principal + Fees)
    const collectHash = await client.sendTransaction({
        to: NPM_ADDRESS,
        data: encodeFunctionData({
            abi: NPM_ABI,
            functionName: 'collect',
            args: [{
                tokenId: BigInt(tokenId),
                recipient: client.account.address,
                amount0Max: 340282366920938463463374607431768211455n, // Max Uint128
                amount1Max: 340282366920938463463374607431768211455n  // Max Uint128
            }]
        })
    });
    console.log(`       - Collected: ${collectHash}`);

    return { decreaseHash, collectHash };
};

/**
 * Swap tokens on Uniswap V3
 */
export const swapUniswap = async (client, { tokenIn, tokenOut, amountIn, fee = 3000, decimalsIn = 18 }) => {
    console.log(`     🦄 Uniswap: Swapping ${amountIn} of ${tokenIn}...`);
    const amountInBig = parseUnits(amountIn.toString(), decimalsIn);

    // 1. Approve Router
    await client.sendTransaction({
        to: tokenIn,
        data: encodeFunctionData({
            abi: ERC20_ABI,
            functionName: 'approve',
            args: [ROUTER_ADDRESS, amountInBig]
        })
    });

    // 2. Execute Swap
    const swapHash = await client.sendTransaction({
        to: ROUTER_ADDRESS,
        data: encodeFunctionData({
            abi: ROUTER_ABI,
            functionName: 'exactInputSingle',
            args: [{
                tokenIn: tokenIn,
                tokenOut: tokenOut,
                fee: fee,
                recipient: client.account.address,
                deadline: BigInt(Math.floor(Date.now() / 1000) + 600),
                amountIn: amountInBig,
                amountOutMinimum: 0n, // 100% Slippage for Demo
                sqrtPriceLimitX96: 0n
            }]
        })
    });
    console.log(`       - Swapped: ${swapHash}`);
    return swapHash;
};
