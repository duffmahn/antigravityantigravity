export default function Home() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-8 text-center">
      <h1 className="text-4xl md:text-6xl font-bold tracking-tight">
        Manage your DeFi Positions <br />
        <span className="text-blue-500">Like a Pro</span>
      </h1>
      <p className="text-lg text-gray-400 max-w-2xl">
        Connect your wallet to view and manage your positions across Uniswap, Aave, and more on EVM chains.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8 w-full max-w-4xl">
        <div className="p-6 rounded-xl bg-gray-900 border border-gray-800 hover:border-blue-500/50 transition-colors">
          <h3 className="text-xl font-semibold mb-2">Portfolio Tracking</h3>
          <p className="text-gray-400">Real-time view of your assets and positions.</p>
        </div>
        <div className="p-6 rounded-xl bg-gray-900 border border-gray-800 hover:border-purple-500/50 transition-colors">
          <h3 className="text-xl font-semibold mb-2">Active Management</h3>
          <p className="text-gray-400">Supply, borrow, swap, and provide liquidity.</p>
        </div>
        <div className="p-6 rounded-xl bg-gray-900 border border-gray-800 hover:border-green-500/50 transition-colors">
          <h3 className="text-xl font-semibold mb-2">Advanced Analytics</h3>
          <p className="text-gray-400">Powered by DeFi Llama & Dune Analytics.</p>
        </div>
      </div>
    </div>
  );
}
