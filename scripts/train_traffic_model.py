import pandas as pd
import numpy as np
import pickle
from pathlib import Path
import warnings
warnings.filterwarnings('ignore')

from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.preprocessing import LabelEncoder


def main():
    print("1. Loading data...", flush=True)
    df = pd.read_csv(
        '/Users/yashkhandelwal/Documents/traffic_congestion/data/raw/traffic.csv',
        parse_dates=['date_time']
    )
    df = df.sort_values('date_time').reset_index(drop=True)
    n_raw = len(df)

    # Dedupe: dataset me same hour ki multiple rows hain (weather text alag)
    # Bina dedupe ke lag_1h = apna hi target ban jaata tha (data leakage)
    df = df.drop_duplicates(subset='date_time', keep='first').reset_index(drop=True)
    print(f"   Raw rows: {n_raw} | deduped by hour: {len(df)}", flush=True)

    # Mark real observations, then hourly reindex (gaps ke liye)
    df['is_observation'] = True
    full_range = pd.date_range(df['date_time'].min(), df['date_time'].max(), freq='h')
    df = df.set_index('date_time').reindex(full_range)
    df.index.name = 'date_time'
    df['is_observation'] = df['is_observation'].fillna(False).astype(bool)
    # Gap hours: last known volume se forward-fill (lags/rollings strictly hourly hon)
    df['traffic_volume'] = df['traffic_volume'].ffill()
    df = df.reset_index()
    n_obs = int(df['is_observation'].sum())
    print(f"   Hourly grid: {len(df)} hours | real observations: {n_obs}", flush=True)

    print("2. Creating datetime features...", flush=True)
    df['hour'] = df['date_time'].dt.hour
    df['day_of_week'] = df['date_time'].dt.dayofweek
    df['month'] = df['date_time'].dt.month
    df['is_weekend'] = (df['day_of_week'] >= 5).astype(np.int8)
    df['is_holiday'] = df['holiday'].notna().astype(np.int8)

    print("3. Encoding weather...", flush=True)
    df['holiday'] = df['holiday'].fillna('None')
    weather_main_le = LabelEncoder()
    df['weather_main_encoded'] = weather_main_le.fit_transform(df['weather_main'].fillna('Unknown'))
    weather_desc_le = LabelEncoder()
    df['weather_desc_encoded'] = weather_desc_le.fit_transform(df['weather_description'].fillna('Unknown'))
    df['temp_c'] = df['temp'] - 273.15

    print("4. Creating lag features...", flush=True)
    for lag in [1, 2, 3, 24, 168]:
        df[f'lag_{lag}h'] = df['traffic_volume'].shift(lag)

    print("5. Creating rolling features (shifted to avoid leakage)...", flush=True)
    for window in [3, 24, 168]:
        df[f'rolling_mean_{window}h'] = df['traffic_volume'].rolling(window).mean().shift(1)
        df[f'rolling_std_{window}h'] = df['traffic_volume'].rolling(window).std().shift(1)

    feature_cols = [
        'hour', 'day_of_week', 'month', 'is_weekend', 'is_holiday',
        'temp_c', 'rain_1h', 'snow_1h', 'clouds_all',
        'weather_main_encoded', 'weather_desc_encoded',
        'lag_1h', 'lag_2h', 'lag_3h', 'lag_24h', 'lag_168h',
        'rolling_mean_3h', 'rolling_mean_24h', 'rolling_mean_168h',
        'rolling_std_3h', 'rolling_std_24h', 'rolling_std_168h',
    ]

    # Train sirf real observation hours pe (gap hours = ffilled history, target nahi)
    df = df[df['is_observation']].dropna(subset=feature_cols).reset_index(drop=True)
    print(f"   Final training shape: {df.shape}", flush=True)

    X = df[feature_cols]
    y = df['traffic_volume']

    n = len(X)
    train_end = int(n * 0.7)
    val_end = int(n * 0.85)

    X_train, y_train = X.iloc[:train_end], y.iloc[:train_end]
    X_val, y_val = X.iloc[train_end:val_end], y.iloc[train_end:val_end]
    X_test, y_test = X.iloc[val_end:], y.iloc[val_end:]

    print(f"6. Split: Train={len(X_train)}, Val={len(X_val)}, Test={len(X_test)}", flush=True)

    print("7. Training Ridge...", flush=True)
    ridge = Ridge(alpha=1.0)
    ridge.fit(X_train, y_train)
    ridge_val_mae = mean_absolute_error(y_val, ridge.predict(X_val))
    ridge_test_mae = mean_absolute_error(y_test, ridge.predict(X_test))
    ridge_test_rmse = np.sqrt(mean_squared_error(y_test, ridge.predict(X_test)))
    ridge_test_r2 = r2_score(y_test, ridge.predict(X_test))
    print(f"   Val MAE={ridge_val_mae:.2f} | Test MAE={ridge_test_mae:.2f} RMSE={ridge_test_rmse:.2f} R2={ridge_test_r2:.4f}", flush=True)

    print("8. Training RandomForest (50 trees)...", flush=True)
    rf = RandomForestRegressor(n_estimators=50, max_depth=12, random_state=42, n_jobs=-1)
    rf.fit(X_train, y_train)
    rf_val_mae = mean_absolute_error(y_val, rf.predict(X_val))
    rf_test_mae = mean_absolute_error(y_test, rf.predict(X_test))
    rf_test_rmse = np.sqrt(mean_squared_error(y_test, rf.predict(X_test)))
    rf_test_r2 = r2_score(y_test, rf.predict(X_test))
    print(f"   Val MAE={rf_val_mae:.2f} | Test MAE={rf_test_mae:.2f} RMSE={rf_test_rmse:.2f} R2={rf_test_r2:.4f}", flush=True)

    if rf_val_mae < ridge_val_mae:
        best_name, best_model = 'RandomForest', rf
        best_metrics = {'val_mae': rf_val_mae, 'test_mae': rf_test_mae, 'test_rmse': rf_test_rmse, 'test_r2': rf_test_r2}
    else:
        best_name, best_model = 'Ridge', ridge
        best_metrics = {'val_mae': ridge_val_mae, 'test_mae': ridge_test_mae, 'test_rmse': ridge_test_rmse, 'test_r2': ridge_test_r2}

    print(f"\n9. Best model: {best_name} (Val MAE={best_metrics['val_mae']:.2f})", flush=True)

    if best_name == 'RandomForest':
        importances = pd.DataFrame({
            'feature': feature_cols,
            'importance': rf.feature_importances_
        }).sort_values('importance', ascending=False)
        print("\nTop 15 features:", flush=True)
        print(importances.head(15).to_string(index=False), flush=True)

    # Defaults for prediction time (when weather data is unavailable from DB)
    weather_defaults = {
        'temp_c': float(df['temp_c'].median()),
        'rain_1h': float(df['rain_1h'].median()),
        'snow_1h': float(df['snow_1h'].median()),
        'clouds_all': float(df['clouds_all'].median()),
        'weather_main': str(df['weather_main'].mode().iloc[0]),
        'weather_description': str(df['weather_description'].mode().iloc[0]),
        'is_holiday': 0,
    }

    model_dir = Path('/Users/yashkhandelwal/Documents/traffic_congestion/backend/ml/traffic_prediction')
    model_dir.mkdir(parents=True, exist_ok=True)

    with open(model_dir / 'model.pkl', 'wb') as f:
        pickle.dump({
            'model': best_model,
            'feature_cols': feature_cols,
            'weather_main_encoder': weather_main_le,
            'weather_desc_encoder': weather_desc_le,
            'weather_defaults': weather_defaults,
            'metrics': best_metrics,
            'model_name': best_name,
        }, f)

    with open(model_dir / 'model_simple.pkl', 'wb') as f:
        pickle.dump(best_model, f)

    print(f"\nModel saved to {model_dir / 'model.pkl'}", flush=True)
    print("DONE!", flush=True)


if __name__ == '__main__':
    main()