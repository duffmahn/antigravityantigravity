import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns
import os

# Load data
data_path = os.path.join(os.getcwd(), 'data', 'theta_gamma_data.csv')
if not os.path.exists(data_path):
    print(f"Error: {data_path} not found")
    exit(1)

df = pd.read_csv(data_path)

# Calculate Theta/Gamma Ratio
# Theta = FeesUSD (Revenue)
# Gamma = Volatility (Risk)
# Avoid division by zero
df['ThetaGammaRatio'] = df['FeesUSD'] / (df['Volatility'] + 1e-9)

# Calculate correlations
correlation_matrix = df[['FeesUSD', 'Volatility', 'RSI', 'BBWidth', 'ThetaGammaRatio']].corr()

print("\n📊 Correlation Matrix:")
print(correlation_matrix)

# Identify "High Theta/Gamma" regime
# We want high fees and low volatility
threshold = df['ThetaGammaRatio'].quantile(0.75) # Top 25%
print(f"\n🎯 High Theta/Gamma Threshold (Top 25%): {threshold:.4f}")

high_ratio_df = df[df['ThetaGammaRatio'] > threshold]
print("\n📈 Average Metrics in High Theta/Gamma Regime:")
print(high_ratio_df[['FeesUSD', 'Volatility', 'RSI', 'BBWidth']].mean())

print("\n📉 Average Metrics in Low Theta/Gamma Regime:")
low_ratio_df = df[df['ThetaGammaRatio'] <= threshold]
print(low_ratio_df[['FeesUSD', 'Volatility', 'RSI', 'BBWidth']].mean())

# Plotting
plt.figure(figsize=(12, 6))
plt.subplot(1, 2, 1)
sns.heatmap(correlation_matrix, annot=True, cmap='coolwarm', vmin=-1, vmax=1)
plt.title('Correlation Matrix')

plt.subplot(1, 2, 2)
plt.scatter(df['Volatility'], df['FeesUSD'], alpha=0.5, c=df['ThetaGammaRatio'], cmap='viridis')
plt.xlabel('Volatility (Gamma)')
plt.ylabel('Fees USD (Theta)')
plt.title('Theta vs Gamma')
plt.colorbar(label='Theta/Gamma Ratio')

plot_path = os.path.join(os.getcwd(), 'data', 'theta_gamma_plot.png')
plt.tight_layout()
plt.savefig(plot_path)
print(f"\n✅ Saved plot to {plot_path}")

# Save analysis results
results = {
    'threshold': threshold,
    'correlations': correlation_matrix.to_dict(),
    'high_regime': high_ratio_df.mean().to_dict(),
    'low_regime': low_ratio_df.mean().to_dict()
}
import json
with open(os.path.join(os.getcwd(), 'data', 'theta_gamma_analysis.json'), 'w') as f:
    json.dump(results, f, indent=2)
