'use client';

import { useState } from 'react';
import { useAccount, useSendTransaction } from 'wagmi';
import { parseEther, parseUnits } from 'viem';
import { Loader2, Play, CheckCircle, AlertCircle, ArrowRight } from 'lucide-react';

const RECIPES = [
    { id: 'The Chameleon', name: 'The Chameleon 🦎', description: 'Hedged LP: Supply Stable, Borrow Volatile, LP Both.' },
    { id: 'The Accumulator', name: 'The Accumulator 🛡️', description: 'Debt Protection: Supply ETH, Borrow ETH, LP ETH/USDC.' },
    { id: 'The Yield Farmer', name: 'The Yield Farmer 🚜', description: 'Leveraged Yield: Supply ETH, Borrow USDC, Farm Compound.' }
];

export default function RecipeBuilder() {
    const { address } = useAccount();
    const { sendTransactionAsync } = useSendTransaction();

    const [selectedRecipe, setSelectedRecipe] = useState(RECIPES[0].id);
    const [collateralAmount, setCollateralAmount] = useState('1');
    const [borrowAmount, setBorrowAmount] = useState('500');

    const [building, setBuilding] = useState(false);
    const [transactions, setTransactions] = useState<any[]>([]);
    const [currentStep, setCurrentStep] = useState(0);
    const [status, setStatus] = useState<'idle' | 'building' | 'ready' | 'executing' | 'done'>('idle');

    const handleBuild = async () => {
        if (!address) return;
        setBuilding(true);
        setStatus('building');
        setTransactions([]);

        try {
            const res = await fetch('/api/recipes/build', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    recipeName: selectedRecipe,
                    userAddress: address,
                    params: {
                        capital: parseFloat(collateralAmount), // Mapping for Chameleon
                        ethCollateral: parseFloat(collateralAmount), // Mapping for others
                        ethAmount: parseFloat(borrowAmount), // Mapping for Chameleon
                        ethBorrowAmount: parseFloat(borrowAmount), // Mapping for Accumulator
                        usdcBorrowAmount: parseFloat(borrowAmount), // Mapping for Yield Farmer
                        usdcWalletAmount: 1000 // Mock wallet amount for LP
                    }
                })
            });

            const data = await res.json();
            if (data.error) throw new Error(data.error);

            setTransactions(data.transactions);
            setStatus('ready');
        } catch (error) {
            console.error(error);
            alert('Failed to build recipe');
            setStatus('idle');
        } finally {
            setBuilding(false);
        }
    };

    const handleExecute = async () => {
        setStatus('executing');
        setCurrentStep(0);

        try {
            for (let i = 0; i < transactions.length; i++) {
                setCurrentStep(i);
                const tx = transactions[i];

                console.log(`Signing Step ${i + 1}: ${tx.description}`);

                // Prompt Wallet Signature
                const hash = await sendTransactionAsync({
                    to: tx.to,
                    data: tx.data,
                    value: BigInt(tx.value)
                });

                console.log(`Tx Sent: ${hash}`);
                // In a real app, we'd wait for receipt here using useWaitForTransaction
                // await waitForTransaction({ hash });
            }
            setStatus('done');
        } catch (error) {
            console.error(error);
            alert('Execution Failed / Rejected');
            setStatus('ready');
        }
    };

    return (
        <div className="bg-[#1a1b23] rounded-xl border border-gray-800 overflow-hidden flex flex-col h-full">
            <div className="p-6 border-b border-gray-800 bg-gray-900/50">
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    🧪 Recipe Builder
                </h2>
                <p className="text-sm text-gray-400 mt-1">Compose and execute atomic DeFi strategies.</p>
            </div>

            <div className="p-6 flex-1 space-y-6">
                {/* 1. Select Recipe */}
                <div>
                    <label className="block text-xs font-medium text-gray-500 uppercase mb-2">Strategy</label>
                    <select
                        value={selectedRecipe}
                        onChange={(e) => setSelectedRecipe(e.target.value)}
                        className="w-full bg-[#0f1014] border border-gray-700 rounded-lg p-3 text-white focus:border-blue-500 outline-none transition-colors"
                    >
                        {RECIPES.map(r => (
                            <option key={r.id} value={r.id}>{r.name}</option>
                        ))}
                    </select>
                    <p className="text-xs text-gray-500 mt-2">
                        {RECIPES.find(r => r.id === selectedRecipe)?.description}
                    </p>
                </div>

                {/* 2. Parameters */}
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-medium text-gray-500 uppercase mb-2">Collateral Amount</label>
                        <input
                            type="number"
                            value={collateralAmount}
                            onChange={(e) => setCollateralAmount(e.target.value)}
                            className="w-full bg-[#0f1014] border border-gray-700 rounded-lg p-3 text-white focus:border-blue-500 outline-none font-mono"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-gray-500 uppercase mb-2">Borrow Amount</label>
                        <input
                            type="number"
                            value={borrowAmount}
                            onChange={(e) => setBorrowAmount(e.target.value)}
                            className="w-full bg-[#0f1014] border border-gray-700 rounded-lg p-3 text-white focus:border-blue-500 outline-none font-mono"
                        />
                    </div>
                </div>

                {/* 3. Action Area */}
                <div className="pt-4 border-t border-gray-800">
                    {status === 'idle' && (
                        <button
                            onClick={handleBuild}
                            disabled={!address || building}
                            className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {building ? <Loader2 className="animate-spin w-4 h-4" /> : <Play className="w-4 h-4" />}
                            {building ? 'Simulating...' : 'Build Recipe'}
                        </button>
                    )}

                    {(status === 'ready' || status === 'executing' || status === 'done') && (
                        <div className="space-y-4">
                            <div className="bg-[#0f1014] rounded-lg p-4 border border-gray-800">
                                <h3 className="text-sm font-medium text-gray-300 mb-3">Transaction Sequence</h3>
                                <div className="space-y-2">
                                    {transactions.map((tx, idx) => (
                                        <div key={idx} className={`flex items-center gap-3 text-sm p-2 rounded ${idx === currentStep && status === 'executing' ? 'bg-blue-500/10 border border-blue-500/30' : ''}`}>
                                            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono
                                                ${idx < currentStep || status === 'done' ? 'bg-green-500 text-black' : 'bg-gray-800 text-gray-400'}
                                            `}>
                                                {idx < currentStep || status === 'done' ? <CheckCircle className="w-3 h-3" /> : idx + 1}
                                            </div>
                                            <span className={idx === currentStep && status === 'executing' ? 'text-white' : 'text-gray-400'}>
                                                {tx.description}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {status !== 'done' ? (
                                <button
                                    onClick={handleExecute}
                                    disabled={status === 'executing'}
                                    className="w-full py-3 bg-green-600 hover:bg-green-500 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                                >
                                    {status === 'executing' ? <Loader2 className="animate-spin w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                                    {status === 'executing' ? 'Signing Transactions...' : 'Execute Sequence'}
                                </button>
                            ) : (
                                <div className="p-3 bg-green-500/10 border border-green-500/30 rounded-lg text-green-400 text-center text-sm flex items-center justify-center gap-2">
                                    <CheckCircle className="w-4 h-4" />
                                    Recipe Executed Successfully!
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
