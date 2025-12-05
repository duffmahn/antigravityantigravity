const fetch = require('node-fetch');

async function checkPools() {
    try {
        const response = await fetch('https://yields.llama.fi/pools');
        const data = await response.json();
        const pools = data.data;

        // Find a pool with rewards to inspect structure
        const sample = pools.find(p => p.apyReward > 0 && p.chain === 'Ethereum');

        console.log('Sample Pool Data:');
        console.log(JSON.stringify(sample, null, 2));
    } catch (error) {
        console.error(error);
    }
}

checkPools();
