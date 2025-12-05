'use client';

import { useZerionPortfolio } from '@/hooks/useZerionPortfolio';
import { useAccount, useBalance } from 'wagmi';
import { formatUnits } from 'viem';

interface WalletBalanceProps {
    address?: `0x${string}`;
}

export function WalletBalance({ address: propAddress }: WalletBalanceProps) {
    const { address: connectedAddress } = useAccount();
    const address = propAddress || connectedAddress;

    const { data: balance, isLoading: isBalanceLoading } = useBalance({ address });
    const { data: portfolio, isLoading: isPortfolioLoading } = useZerionPortfolio(address);

    if (isBalanceLoading) return <div className="p-6 rounded-xl bg-gray-900 border border-gray-800 animate-pulse h-40"></div>;

    return (
        <div className="p-6 rounded-xl bg-gray-900 border border-gray-800 space-y-6">
            {/* Native Balance */}
            <div>
                <h3 className="text-gray-400 text-sm font-medium mb-2">Native Balance</h3>
                <div className="text-3xl font-bold text-white">
                    {balance ? Number(formatUnits(balance.value, balance.decimals)).toFixed(4) : '0.0000'}
                    <span className="text-lg text-gray-500 ml-2">{balance?.symbol}</span>
                </div>
            </div>

            {/* Zerion Portfolio */}
            {portfolio.length > 0 && (
                <div>
                    <h3 className="text-gray-400 text-sm font-medium mb-3">Portfolio Assets (Zerion)</h3>
                    <div className="space-y-3">
                        {portfolio.slice(0, 5).map((pos) => (
                            <div key={pos.id} className="flex justify-between items-center">
                                <div className="flex items-center gap-2">
                                    {pos.attributes.fungible_info.icon?.url && (
                                        <img src={pos.attributes.fungible_info.icon.url} alt="" className="w-6 h-6 rounded-full" />
                                    )}
                                    <span className="text-white font-medium">{pos.attributes.fungible_info.symbol}</span>
                                </div>
                                <div className="text-right">
                                    <div className="text-white">${pos.attributes.value?.toFixed(2) ?? '0.00'}</div>
                                    <div className="text-xs text-gray-500">
                                        {pos.attributes.quantity.float.toFixed(4)} {pos.attributes.fungible_info.symbol}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <div className="pt-2 border-t border-gray-800 text-xs text-gray-500 truncate">
                {address}
            </div>
        </div>
    );
}
