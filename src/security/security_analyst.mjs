import fs from 'fs/promises';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const OUTPUT_FILE = path.join(DATA_DIR, 'security_report.json');

async function fetchJson(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.statusText}`);
    return res.json();
}

async function runSecurityAnalysis() {
    console.log('🛡️  Security Analyst: Scanning for threats and audits...');

    try {
        // 1. Fetch Hacks/Exploits (DeFi Llama)
        console.log('   Fetching exploit history...');
        const hacksData = await fetchJson('https://api.llama.fi/hacks');

        // 2. Fetch Protocol Data (for Audits)
        console.log('   Fetching protocol audit logs...');
        const protocolsData = await fetchJson('https://api.llama.fi/protocols');

        // Process Hacks
        const recentHacks = hacksData.filter(h => {
            const date = new Date(h.date * 1000);
            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
            return date > thirtyDaysAgo;
        }).map(h => ({
            date: new Date(h.date * 1000).toISOString().split('T')[0],
            protocol: h.name,
            chain: h.chain,
            classification: h.classification,
            technique: h.technique,
            amountLost: h.amount,
            bridge: h.bridge // often indicates if it was a bridge hack
        }));

        // Process Audits (Extract from protocols)
        // We'll focus on top 50 TVL protocols to keep it manageable for now
        const topProtocols = protocolsData
            .sort((a, b) => (b.tvl || 0) - (a.tvl || 0))
            .slice(0, 50)
            .map(p => ({
                name: p.name,
                symbol: p.symbol,
                chain: p.chain,
                audits: p.audits || [], // DeFi Llama often has an 'audits' field or 'audit_links'
                audit_links: p.audit_links || []
            }));

        const securityReport = {
            timestamp: new Date().toISOString(),
            summary: {
                total_hacks_tracked: hacksData.length,
                recent_hacks_30d: recentHacks.length,
                protocols_monitored: topProtocols.length
            },
            recent_exploits: recentHacks,
            protocol_audits: topProtocols
        };

        // Ensure data dir exists
        await fs.mkdir(DATA_DIR, { recursive: true });

        // Save Report
        await fs.writeFile(OUTPUT_FILE, JSON.stringify(securityReport, null, 2));
        console.log(`✅ Security Analyst: Report saved to ${OUTPUT_FILE}`);

        if (recentHacks.length > 0) {
            console.log(`\n⚠️  RECENT EXPLOITS DETECTED (${recentHacks.length}):`);
            recentHacks.forEach(h => {
                console.log(`   - ${h.date} | ${h.protocol} (${h.chain}): $${(h.amountLost / 1000000).toFixed(2)}M lost via ${h.technique}`);
            });
        } else {
            console.log('\n✅ No major exploits detected in the last 30 days.');
        }

    } catch (error) {
        console.error('❌ Security Analyst: Failed to gather intelligence', error);
        process.exit(1);
    }
}

runSecurityAnalysis();
