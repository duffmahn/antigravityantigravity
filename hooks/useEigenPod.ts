import { useReadContract, useAccount } from 'wagmi';
import { EigenPodManagerABI, EIGEN_POD_MANAGER_ADDRESS, EigenPodABI } from '@/abis/EigenPodManager';

export function useEigenPod() {
    const { address } = useAccount();

    // 1. Check if user has a pod
    const { data: hasPod } = useReadContract({
        address: EIGEN_POD_MANAGER_ADDRESS,
        abi: EigenPodManagerABI,
        functionName: 'hasPod',
        args: [address as `0x${string}`],
        query: {
            enabled: !!address,
        }
    });

    // 2. Get Pod Address
    const { data: podAddress } = useReadContract({
        address: EIGEN_POD_MANAGER_ADDRESS,
        abi: EigenPodManagerABI,
        functionName: 'getPod',
        args: [address as `0x${string}`],
        query: {
            enabled: !!address && !!hasPod,
        }
    });

    // 3. Get Pod Details (Validator Count)
    const { data: validatorCount } = useReadContract({
        address: podAddress,
        abi: EigenPodABI,
        functionName: 'validatorCount',
        query: {
            enabled: !!podAddress,
        }
    });

    return {
        hasPod,
        podAddress,
        validatorCount: validatorCount ? Number(validatorCount) : 0
    };
}
