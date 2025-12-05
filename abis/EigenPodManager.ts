export const EigenPodManagerABI = [
    {
        "inputs": [{ "internalType": "address", "name": "podOwner", "type": "address" }],
        "name": "getPod",
        "outputs": [{ "internalType": "contract IEigenPod", "name": "", "type": "address" }],
        "stateMutability": "view",
        "type": "function"
    },
    {
        "inputs": [{ "internalType": "address", "name": "podOwner", "type": "address" }],
        "name": "hasPod",
        "outputs": [{ "internalType": "bool", "name": "", "type": "bool" }],
        "stateMutability": "view",
        "type": "function"
    }
] as const;

export const EIGEN_POD_MANAGER_ADDRESS = "0x91E677b07F7AF907ec9a428aafA9fc14a0d3A338";

export const EigenPodABI = [
    {
        "inputs": [],
        "name": "podOwner",
        "outputs": [{ "internalType": "address", "name": "", "type": "address" }],
        "stateMutability": "view",
        "type": "function"
    },
    {
        "inputs": [],
        "name": "validatorCount",
        "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
        "stateMutability": "view",
        "type": "function"
    }
    // Add more functions as needed (e.g., withdrawableRestakedETH)
] as const;
