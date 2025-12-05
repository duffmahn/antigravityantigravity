import { useReadContract, useAccount } from 'wagmi';
import { AavePoolV3ABI, AAVE_POOL_ADDRESSES } from '@/abis/AavePoolV3';

export function useAaveData(address?: `0x${string}`) {
    const { address: connectedAddress, chainId } = useAccount();
    const targetAddress = address || connectedAddress;
    const poolAddress = chainId ? AAVE_POOL_ADDRESSES[chainId] : undefined;

    return useReadContract({
        address: poolAddress,
        abi: AavePoolV3ABI,
        functionName: 'getUserAccountData',
        args: [targetAddress as `0x${string}`],
        query: {
            enabled: !!targetAddress && !!poolAddress,
        }
    });
}
