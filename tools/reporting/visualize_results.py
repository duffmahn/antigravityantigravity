import pandas as pd
import matplotlib.pyplot as plt
import json
import os

# Configuration
CSV_FILE = "data/optimization_results.csv"
OUTPUT_DIR = "data/plots"

def visualize():
    if not os.path.exists(CSV_FILE):
        print(f"❌ File not found: {CSV_FILE}")
        return

    os.makedirs(OUTPUT_DIR, exist_ok=True)
    
    print("🚀 Generating visualizations...")
    
    # Load Data
    df = pd.read_csv(CSV_FILE)
    
    # Parse Config
    df['ConfigDict'] = df['Config'].apply(json.loads)
    df['BaseWidth'] = df['ConfigDict'].apply(lambda x: x.get('baseWidth', x.get('minWidth', 0)))
    
    # Plot 1: PnL by Strategy
    plt.figure(figsize=(10, 6))
    for strategy in df['Strategy'].unique():
        subset = df[df['Strategy'] == strategy]
        subset = subset.sort_values('BaseWidth')
        plt.plot(subset['BaseWidth'], subset['PnL'], marker='o', label=strategy)
        
    plt.title('PnL vs Range Width')
    plt.xlabel('Range Width (Base/Min)')
    plt.ylabel('PnL ($)')
    plt.legend()
    plt.grid(True)
    
    plot_path = f"{OUTPUT_DIR}/pnl_vs_width.png"
    plt.savefig(plot_path)
    print(f"📊 Saved plot to {plot_path}")
    
    # Plot 2: Trade Count vs Width
    plt.figure(figsize=(10, 6))
    for strategy in df['Strategy'].unique():
        subset = df[df['Strategy'] == strategy]
        subset = subset.sort_values('BaseWidth')
        plt.plot(subset['BaseWidth'], subset['Trades'], marker='x', linestyle='--', label=strategy)
        
    plt.title('Trade Count vs Range Width')
    plt.xlabel('Range Width (Base/Min)')
    plt.ylabel('Number of Trades')
    plt.legend()
    plt.grid(True)
    
    plot_path = f"{OUTPUT_DIR}/trades_vs_width.png"
    plt.savefig(plot_path)
    print(f"📊 Saved plot to {plot_path}")

if __name__ == "__main__":
    visualize()
