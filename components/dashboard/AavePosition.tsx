'use client';

import { useAaveData } from '@/hooks/useAaveData';
import { formatUnits } from 'viem';
import { useAccount } from 'wagmi';

interface AavePositionProps {
    address?: `0x${string}`;
}

export function AavePosition({ address: propAddress }: AavePositionProps) {
    const { address: connectedAddress } = useAccount();
    const address = propAddress || connectedAddress;

    const { data, isError, isLoading } = useAaveData(address);

    if (isLoading) return <div className="p-6 rounded-xl bg-gray-900 border border-gray-800 animate-pulse h-40"></div>;
    if (isError) return <div className="p-6 rounded-xl bg-gray-900 border border-gray-800 text-red-500">Error fetching Aave data</div>;
    if (!data) return null;

    const [
        totalCollateralBase,
        totalDebtBase,
        availableBorrowsBase,
        currentLiquidationThreshold,
        ltv,
        healthFactor
    ] = data;

    // Aave V3 base units are 8 decimals for USD values
    const collateralUSD = parseFloat(formatUnits(totalCollateralBase, 8)).toFixed(2);
    const debtUSD = parseFloat(formatUnits(totalDebtBase, 8)).toFixed(2);
    const health = parseFloat(formatUnits(healthFactor, 18)).toFixed(2);

    return (
        <div className="p-6 rounded-xl bg-gray-900 border border-gray-800">
            <h3 className="text-xl font-semibold mb-4 text-purple-400">Aave V3 Position</h3>
            <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col">
                    <span className="text-sm text-gray-400">Collateral</span>
                    <span className="text-lg font-bold">${collateralUSD}</span>
                </div>
                <div className="flex flex-col">
                    <span className="text-sm text-gray-400">Debt</span>
                    <span className="text-lg font-bold">${debtUSD}</span>
                </div>
                <div className="flex flex-col col-span-2">
                    <span className="text-sm text-gray-400">Health Factor</span>
                    <span className={`text-lg font-bold ${parseFloat(health) < 1.5 ? 'text-red-500' : 'text-green-500'}`}>
                        {parseFloat(health) > 100 ? '> 100' : health}
                    </span>
                </div>
            </div>
        </div>
    );
}
