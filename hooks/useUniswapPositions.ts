import { useReadContract, useReadContracts, useAccount } from 'wagmi';
import { UniswapNFTManagerABI, UNISWAP_NFT_MANAGER_ADDRESS } from '@/abis/UniswapNFTManager';
import { useMemo } from 'react';

export function useUniswapPositions(address?: `0x${string}`) {
    const { address: connectedAddress } = useAccount();
    const targetAddress = address || connectedAddress;

    // 1. Fetch Balance
    const { data: balance } = useReadContract({
        address: UNISWAP_NFT_MANAGER_ADDRESS,
        abi: UniswapNFTManagerABI,
        functionName: 'balanceOf',
        args: [targetAddress as `0x${string}`],
        query: {
            enabled: !!targetAddress,
        },
    });

    // 2. Prepare calls for tokenOfOwnerByIndex
    const tokenIndexCalls = useMemo(() => {
        if (!balance) return [];
        const count = Number(balance);
        return Array.from({ length: count }).map((_, i) => ({
            address: UNISWAP_NFT_MANAGER_ADDRESS,
            abi: UniswapNFTManagerABI,
            functionName: 'tokenOfOwnerByIndex',
            args: [targetAddress as `0x${string}`, BigInt(i)],
        } as const));
    }, [balance, targetAddress]);

    // 3. Fetch Token IDs
    const { data: tokenIds } = useReadContracts({
        contracts: tokenIndexCalls,
        query: {
            enabled: tokenIndexCalls.length > 0,
        },
    });

    // 4. Prepare calls for positions
    const positionCalls = useMemo(() => {
        if (!tokenIds) return [];
        return tokenIds.map((result) => {
            if (result.status !== 'success') return null;
            return {
                address: UNISWAP_NFT_MANAGER_ADDRESS,
                abi: UniswapNFTManagerABI,
                functionName: 'positions',
                args: [result.result],
            } as const;
        }).filter((call): call is NonNullable<typeof call> => call !== null);
    }, [tokenIds]);

    // 5. Fetch Positions
    const { data: positions, isLoading, isError } = useReadContracts({
        contracts: positionCalls,
        query: {
            enabled: positionCalls.length > 0,
        },
    });

    return {
        balance,
        positions: positions?.map(p => p.status === 'success' ? p.result : null).filter(Boolean),
        isLoading: isLoading && !!balance, // Only loading if we expect data
        isError
    };
}
