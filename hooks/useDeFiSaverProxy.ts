import { useReadContract, useAccount } from 'wagmi';
import { DSProxyRegistryABI, DS_PROXY_REGISTRY_ADDRESS } from '@/abis/DSProxyRegistry';

export function useDeFiSaverProxy() {
    const { address } = useAccount();

    const { data: proxyAddress, isLoading } = useReadContract({
        address: DS_PROXY_REGISTRY_ADDRESS,
        abi: DSProxyRegistryABI,
        functionName: 'proxies',
        args: [address as `0x${string}`],
        query: {
            enabled: !!address,
        }
    });

    return {
        proxyAddress: proxyAddress === '0x0000000000000000000000000000000000000000' ? null : proxyAddress,
        isLoading
    };
}
