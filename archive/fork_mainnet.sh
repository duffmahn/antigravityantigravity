#!/bin/bash
# Fork Arbitrum Mainnet using Anvil

# Configuration
FORK_RPC=${FORK_RPC:-http://localhost:8545}
ARBITRUM_RPC=${ARBITRUM_RPC_URL:-https://arb1.arbitrum.io/rpc}

echo "🍴 Forking Arbitrum Mainnet (latest block)..."
echo "   RPC: $FORK_RPC"
echo ""

# Launch Anvil fork at latest block (no archive node needed)
~/.foundry/bin/anvil \
  --fork-url "$ARBITRUM_RPC" \
  --port 8545 \
  --chain-id 42161 \
  --accounts 10 \
  --balance 10000 \
  --gas-limit 30000000 \
  --code-size-limit 50000

# Note: Anvil will run in foreground. Use Ctrl+C to stop.

