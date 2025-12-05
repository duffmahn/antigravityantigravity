#!/usr/bin/env node
/**
 * MEV Log Summary Script
 * 
 * Parses logs/mev_protection.log (JSON Lines) and outputs statistics.
 * 
 * Usage: node src/analysis/mev_log_summary.mjs
 * 
 * Output:
 * - Summary to stdout
 * - Writes data/mev_summary.json
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.join(__dirname, '../..');

const LOG_FILE = path.join(PROJECT_ROOT, 'logs', 'mev_protection.log');
const OUTPUT_FILE = path.join(PROJECT_ROOT, 'data', 'mev_summary.json');

/**
 * Parse JSON Lines log file
 */
function parseLogFile(filePath) {
    if (!fs.existsSync(filePath)) {
        console.log(`⚠️  Log file not found: ${filePath}`);
        console.log('   MEV logging starts when beforeSwap() is called.');
        return [];
    }

    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.trim().split('\n').filter(line => line.length > 0);

    const events = [];
    let parseErrors = 0;

    for (const line of lines) {
        try {
            events.push(JSON.parse(line));
        } catch (e) {
            parseErrors++;
        }
    }

    if (parseErrors > 0) {
        console.log(`⚠️  ${parseErrors} lines failed to parse`);
    }

    return events;
}

/**
 * Compute statistics from events
 */
function computeStats(events) {
    if (events.length === 0) {
        return {
            totalEvents: 0,
            message: 'No MEV events logged yet'
        };
    }

    // Count by event type
    const eventTypes = {};
    for (const e of events) {
        const type = e.event || 'UNKNOWN';
        eventTypes[type] = (eventTypes[type] || 0) + 1;
    }

    // Count by action
    const actions = {};
    for (const e of events) {
        const action = e.action || 'UNKNOWN';
        actions[action] = (actions[action] || 0) + 1;
    }

    // Numeric stats for slippage, gasPrice, riskLevel
    const slippages = events.map(e => e.slippage).filter(v => typeof v === 'number');
    const gasPrices = events.map(e => e.gasPrice).filter(v => typeof v === 'number');
    const riskLevels = events.map(e => e.riskLevel).filter(v => typeof v === 'number');
    const txValues = events.map(e => e.txValue).filter(v => typeof v === 'number');

    function computeNumericStats(arr, label) {
        if (arr.length === 0) return { count: 0 };
        return {
            count: arr.length,
            min: Math.min(...arr),
            max: Math.max(...arr),
            avg: arr.reduce((a, b) => a + b, 0) / arr.length
        };
    }

    // Time range
    const timestamps = events
        .map(e => e.timestamp)
        .filter(t => t)
        .map(t => new Date(t).getTime())
        .filter(t => !isNaN(t));

    let timeRange = null;
    if (timestamps.length >= 2) {
        const minTime = new Date(Math.min(...timestamps));
        const maxTime = new Date(Math.max(...timestamps));
        timeRange = {
            start: minTime.toISOString(),
            end: maxTime.toISOString(),
            durationMinutes: Math.round((maxTime - minTime) / 60000)
        };
    }

    return {
        totalEvents: events.length,
        eventTypes,
        actions,
        slippage: computeNumericStats(slippages, 'slippage'),
        gasPrice: computeNumericStats(gasPrices, 'gasPrice'),
        riskLevel: computeNumericStats(riskLevels, 'riskLevel'),
        txValue: computeNumericStats(txValues, 'txValue'),
        timeRange,
        flashbotsUsage: {
            total: events.filter(e => e.useFlashbots === true).length,
            percentage: events.length > 0
                ? ((events.filter(e => e.useFlashbots === true).length / events.length) * 100).toFixed(2) + '%'
                : 'N/A'
        }
    };
}

/**
 * Print human-readable summary
 */
function printSummary(stats) {
    console.log('\n═══════════════════════════════════════════════════════════');
    console.log('               📊 MEV PROTECTION LOG SUMMARY');
    console.log('═══════════════════════════════════════════════════════════\n');

    if (stats.message) {
        console.log(`  ${stats.message}\n`);
        return;
    }

    console.log(`  Total Events: ${stats.totalEvents}`);

    if (stats.timeRange) {
        console.log(`  Time Range: ${stats.timeRange.durationMinutes} minutes`);
        console.log(`    Start: ${stats.timeRange.start}`);
        console.log(`    End: ${stats.timeRange.end}`);
    }

    console.log('\n  📌 Events by Type:');
    for (const [type, count] of Object.entries(stats.eventTypes)) {
        console.log(`    ${type}: ${count}`);
    }

    console.log('\n  🎯 Events by Action:');
    for (const [action, count] of Object.entries(stats.actions)) {
        const pct = ((count / stats.totalEvents) * 100).toFixed(1);
        console.log(`    ${action}: ${count} (${pct}%)`);
    }

    console.log('\n  🛡️  Flashbots Usage:');
    console.log(`    Protected: ${stats.flashbotsUsage.total} (${stats.flashbotsUsage.percentage})`);

    if (stats.slippage.count > 0) {
        console.log('\n  📉 Slippage:');
        console.log(`    Min: ${(stats.slippage.min * 100).toFixed(4)}%`);
        console.log(`    Max: ${(stats.slippage.max * 100).toFixed(4)}%`);
        console.log(`    Avg: ${(stats.slippage.avg * 100).toFixed(4)}%`);
    }

    if (stats.gasPrice.count > 0) {
        console.log('\n  ⛽ Gas Price (gwei):');
        console.log(`    Min: ${stats.gasPrice.min.toFixed(2)}`);
        console.log(`    Max: ${stats.gasPrice.max.toFixed(2)}`);
        console.log(`    Avg: ${stats.gasPrice.avg.toFixed(2)}`);
    }

    if (stats.riskLevel.count > 0) {
        console.log('\n  ⚠️  Risk Level:');
        console.log(`    Min: ${stats.riskLevel.min}`);
        console.log(`    Max: ${stats.riskLevel.max}`);
        console.log(`    Avg: ${stats.riskLevel.avg.toFixed(1)}`);
    }

    if (stats.txValue.count > 0) {
        console.log('\n  💰 Transaction Value ($):');
        console.log(`    Min: $${stats.txValue.min.toFixed(2)}`);
        console.log(`    Max: $${stats.txValue.max.toFixed(2)}`);
        console.log(`    Avg: $${stats.txValue.avg.toFixed(2)}`);
    }

    console.log('\n═══════════════════════════════════════════════════════════\n');
}

/**
 * Write summary to JSON file
 */
function writeSummaryFile(stats) {
    // Ensure data directory exists
    const dataDir = path.dirname(OUTPUT_FILE);
    if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
    }

    const output = {
        generatedAt: new Date().toISOString(),
        logFile: LOG_FILE,
        ...stats
    };

    fs.writeFileSync(OUTPUT_FILE, JSON.stringify(output, null, 2));
    console.log(`📁 Summary written to: ${OUTPUT_FILE}`);
}

/**
 * Main
 */
function main() {
    console.log('🔍 Parsing MEV protection logs...');
    console.log(`   Log file: ${LOG_FILE}`);

    const events = parseLogFile(LOG_FILE);
    const stats = computeStats(events);

    printSummary(stats);
    writeSummaryFile(stats);
}

main();
