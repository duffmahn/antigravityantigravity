export const DSProxyRegistryABI = [
    {
        "constant": true,
        "inputs": [{ "name": "_owner", "type": "address" }],
        "name": "proxies",
        "outputs": [{ "name": "", "type": "address" }],
        "payable": false,
        "stateMutability": "view",
        "type": "function"
    },
    {
        "constant": false,
        "inputs": [],
        "name": "build",
        "outputs": [{ "name": "proxy", "type": "address" }],
        "payable": false,
        "stateMutability": "nonpayable",
        "type": "function"
    }
] as const;

export const DS_PROXY_REGISTRY_ADDRESS = "0x4678f0a6958e4d2bc4f1baf7bc52e8f3564f3fe4";
