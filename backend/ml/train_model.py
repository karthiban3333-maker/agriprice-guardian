import os
from pathlib import Path
from typing import Dict, Any, Optional
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error

ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"
ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

FEATURE_COLS = [
    "prev_1d",
    "prev_3d",
    "ma_7d",
    "ma_30d",
    "month",
    "dayofweek",
    "prev_arrival",
]


def prepare_lag_features(df: pd.DataFrame) -> pd.DataFrame:
    """
    Sort chronologically and compute strictly past-only lag features
    so no future information leaks into training samples.
    """
    data = df.copy()
    data["price_date"] = pd.to_datetime(data["price_date"])
    data = data.sort_values("price_date").drop_duplicates(subset=["price_date"], keep="last").reset_index(drop=True)

    # Clean missing arrival values conservatively using past forward-fill, then median of past
    if "arrival_quantity" not in data.columns:
        data["arrival_quantity"] = np.nan
    data["arrival_clean"] = pd.to_numeric(data["arrival_quantity"], errors="coerce")
    data["arrival_clean"] = data["arrival_clean"].ffill().fillna(0.0)

    data["prev_1d"] = data["modal_price"].shift(1)
    data["prev_3d"] = data["modal_price"].shift(3)
    data["ma_7d"] = data["modal_price"].shift(1).rolling(window=7, min_periods=3).mean()
    data["ma_30d"] = data["modal_price"].shift(1).rolling(window=30, min_periods=10).mean()
    data["month"] = data["price_date"].dt.month
    data["dayofweek"] = data["price_date"].dt.dayofweek
    data["prev_arrival"] = data["arrival_clean"].shift(1)

    return data


def train_rf_model(df: pd.DataFrame, crop_id: str, mandi_id: str) -> Dict[str, Any]:
    """
    Train RandomForestRegressor using chronological train/test split.
    Falls back to Moving Average baseline if insufficient samples for RF,
    or returns insufficient_data if < 10 historical records.
    """
    if len(df) < 10:
        return {
            "status": "insufficient_data",
            "message": "Insufficient historical data for a reliable forecast.",
            "observations": len(df),
        }

    feat_df = prepare_lag_features(df)
    clean_df = feat_df.dropna(subset=["prev_1d", "prev_3d", "ma_7d", "ma_30d", "prev_arrival"]).reset_index(drop=True)

    if len(clean_df) < 12:
        # Moving-average baseline fallback
        sorted_df = df.sort_values("price_date").reset_index(drop=True)
        prices = sorted_df["modal_price"].astype(float).values
        if len(prices) >= 8:
            # Evaluate 7-day moving average MAE over last 3 chronological points
            preds, actuals = [], []
            for i in range(max(7, len(prices) - 3), len(prices)):
                preds.append(float(np.mean(prices[i - 7 : i])))
                actuals.append(float(prices[i]))
            mae = float(mean_absolute_error(actuals, preds)) if actuals else 0.0
            std_err = float(np.std(np.array(actuals) - np.array(preds))) if len(actuals) > 1 else mae
        else:
            mae = 0.0
            std_err = float(np.std(prices[-7:])) if len(prices) > 1 else 0.0

        return {
            "status": "moving_average_baseline",
            "model_name": "7-Day Moving Average Baseline",
            "mae_score": round(mae, 2),
            "residual_std": round(max(std_err, mae), 2),
            "observations": len(df),
            "feat_df": feat_df,
        }

    # Chronological split: 80% train, 20% test (never random split for time series!)
    split_idx = max(8, int(len(clean_df) * 0.8))
    if split_idx >= len(clean_df):
        split_idx = len(clean_df) - 2

    train_df = clean_df.iloc[:split_idx]
    test_df = clean_df.iloc[split_idx:]

    X_train = train_df[FEATURE_COLS]
    y_train = train_df["modal_price"].astype(float)
    X_test = test_df[FEATURE_COLS]
    y_test = test_df["modal_price"].astype(float)

    model = RandomForestRegressor(
        n_estimators=120,
        max_depth=8,
        min_samples_leaf=2,
        random_state=42,
    )
    model.fit(X_train, y_train)

    y_pred_test = model.predict(X_test)
    mae = float(mean_absolute_error(y_test, y_pred_test))
    residuals = y_test.values - y_pred_test
    residual_std = float(np.std(residuals)) if len(residuals) > 1 else mae

    # Refit on all available clean chronological data before saving for future forecasting
    model.fit(clean_df[FEATURE_COLS], clean_df["modal_price"].astype(float))

    artifact_path = ARTIFACTS_DIR / f"rf_{crop_id}_{mandi_id}.joblib"
    joblib.dump(
        {
            "model": model,
            "mae_score": round(mae, 2),
            "residual_std": round(max(residual_std, mae * 0.8), 2),
            "observations": len(df),
            "feature_cols": FEATURE_COLS,
        },
        artifact_path,
    )

    return {
        "status": "trained",
        "model_name": "RandomForestRegressor (Time-Series Lag Model)",
        "mae_score": round(mae, 2),
        "residual_std": round(max(residual_std, mae * 0.8), 2),
        "observations": len(df),
        "artifact_path": str(artifact_path),
        "model": model,
        "feat_df": feat_df,
    }
