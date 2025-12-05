import csv
import json
import os

CSV_FILE = "data/optimization_results.csv"
OUTPUT_FILE = "data/report.html"

def generate_report():
    if not os.path.exists(CSV_FILE):
        print(f"❌ File not found: {CSV_FILE}")
        return

    # Read Data
    data = []
    with open(CSV_FILE, 'r') as f:
        reader = csv.DictReader(f)
        for row in reader:
            config = json.loads(row['Config'])
            # Extract width for plotting
            width = config.get('baseWidth') or config.get('minWidth') or 0
            
            data.append({
                "strategy": row['Strategy'],
                "pnl": float(row['PnL']),
                "trades": int(row['Trades']),
                "width": float(width),
                "config": row['Config']
            })

    # Prepare Data for Chart.js
    strategies = sorted(list(set(d['strategy'] for d in data)))
    datasets = []
    
    colors = ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF']
    
    for i, strat in enumerate(strategies):
        strat_data = [d for d in data if d['strategy'] == strat]
        strat_data.sort(key=lambda x: x['width'])
        
        datasets.append({
            "label": strat,
            "data": [{"x": d['width'], "y": d['pnl']} for d in strat_data],
            "borderColor": colors[i % len(colors)],
            "backgroundColor": colors[i % len(colors)],
            "showLine": True,
            "fill": False
        })

    # Generate HTML
    html_content = f"""
<!DOCTYPE html>
<html>
<head>
    <title>Optimization Results</title>
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <style>
        body {{ font-family: sans-serif; padding: 20px; background: #f4f4f9; }}
        .container {{ max-width: 1000px; margin: 0 auto; background: white; padding: 20px; border-radius: 8px; box-shadow: 0 2px 5px rgba(0,0,0,0.1); }}
        h1 {{ text-align: center; color: #333; }}
        canvas {{ margin-top: 20px; }}
        table {{ width: 100%; border-collapse: collapse; margin-top: 30px; }}
        th, td {{ padding: 10px; border: 1px solid #ddd; text-align: left; }}
        th {{ background: #f8f9fa; }}
    </style>
</head>
<body>
    <div class="container">
        <h1>🚀 Optimization Report</h1>
        
        <canvas id="pnlChart"></canvas>
        
        <h2>🏆 Top Configurations</h2>
        <table>
            <thead>
                <tr>
                    <th>Rank</th>
                    <th>Strategy</th>
                    <th>PnL ($)</th>
                    <th>Trades</th>
                    <th>Width</th>
                </tr>
            </thead>
            <tbody>
                {''.join(f"<tr><td>{i+1}</td><td>{d['strategy']}</td><td>{d['pnl']:.2f}</td><td>{d['trades']}</td><td>{d['width']:.3f}</td></tr>" for i, d in enumerate(sorted(data, key=lambda x: x['pnl'], reverse=True)[:10]))}
            </tbody>
        </table>
    </div>

    <script>
        const ctx = document.getElementById('pnlChart').getContext('2d');
        new Chart(ctx, {{
            type: 'scatter',
            data: {{
                datasets: {json.dumps(datasets)}
            }},
            options: {{
                responsive: true,
                plugins: {{
                    title: {{
                        display: true,
                        text: 'PnL vs Range Width'
                    }},
                    tooltip: {{
                        callbacks: {{
                            label: function(context) {{
                                return context.dataset.label + ': Width ' + context.parsed.x + ', PnL $' + context.parsed.y;
                            }}
                        }}
                    }}
                }},
                scales: {{
                    x: {{
                        type: 'linear',
                        position: 'bottom',
                        title: {{ display: true, text: 'Range Width (Base/Min)' }}
                    }},
                    y: {{
                        title: {{ display: true, text: 'PnL ($)' }}
                    }}
                }}
            }}
        }});
    </script>
</body>
</html>
    """
    
    with open(OUTPUT_FILE, 'w') as f:
        f.write(html_content)
        
    print(f"✅ Report generated: {OUTPUT_FILE}")

if __name__ == "__main__":
    generate_report()
