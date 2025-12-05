'use client';

import { useUniswapPositions } from '@/hooks/useUniswapPositions';
import { formatUnits } from 'viem';
import { useAccount } from 'wagmi';

interface UniswapPositionsProps {
    address?: `0x${string}`;
}

export function UniswapPositions({ address: propAddress }: UniswapPositionsProps) {
    const { address: connectedAddress } = useAccount();
    const address = propAddress || connectedAddress;

    const { positions, isLoading, isError, balance } = useUniswapPositions(address);

    if (isLoading) return <div className="p-6 rounded-xl bg-gray-900 border border-gray-800 animate-pulse h-40"></div>;
    if (isError) return <div className="p-6 rounded-xl bg-gray-900 border border-gray-800 text-red-500">Error fetching Uniswap data</div>;

    if (!positions || positions.length === 0) {
        return (
            <div className="p-6 rounded-xl bg-gray-900 border border-gray-800">
                <h3 className="text-xl font-semibold mb-4 text-pink-500">Uniswap V3</h3>
                <p className="text-gray-400">No active positions found.</p>
            </div>
        );
    }

    return (
        <div className="p-6 rounded-xl bg-gray-900 border border-gray-800 col-span-1 md:col-span-2 lg:col-span-1">
            <h3 className="text-xl font-semibold mb-4 text-pink-500">Uniswap V3 ({Number(balance)})</h3>
            <div className="flex flex-col gap-4 max-h-60 overflow-y-auto">
                {positions.map((pos: any, idx: number) => (
                    <div key={idx} className="p-3 bg-gray-950 rounded-lg border border-gray-800">
                        <div className="flex justify-between items-center mb-2">
                            <span className="text-sm font-medium text-gray-300">Position #{idx + 1}</span>
                            <span className="text-xs text-green-400 bg-green-400/10 px-2 py-1 rounded">Active</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                            <div className="flex flex-col">
                                <span className="text-gray-500 text-xs">Liquidity</span>
                                <span className="font-mono">{pos[7].toString().slice(0, 6)}...</span>
                            </div>
                            <div className="flex flex-col">
                                <span className="text-gray-500 text-xs">Fee Tier</span>
                                <span className="font-mono">{pos[4]}</span>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
