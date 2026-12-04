from datetime import date, timedelta
from typing import Dict, Any, List
import numpy as np
import pandas as pd

from ml.train_model import train_rf_model, FEATURE_COLS


def generate_price_forecast(
    historical_records: List[Dict[str, Any]],
    crop_id: str,
    mandi_id: str,
    horizon_days: int = 3,
) -> Dict[str, Any]:
    """
    Generate 3-day or 7-day price forecast from chronological historical market prices.
    Returns explicit insufficient-data message if < 10 observations exist.
    """
    if not historical_records or len(historical_records) < 10:
        return {
            "can_forecast": False,
            "message": "Insufficient historical data for a reliable forecast.",
            "observations": len(historical_records) if historical_records else 0,
            "model_name": None,
            "mae_score": None,
            "trend": "Unknown",
            "forecasts": [],
        }

    df = pd.DataFrame(historical_records)
    train_res = train_rf_model(df, crop_id=crop_id, mandi_id=mandi_id)

    if train_res["status"] == "insufficient_data":
        return {
            "can_forecast": False,
            "message": train_res["message"],
            "observations": train_res["observations"],
            "model_name": None,
            "mae_score": None,
            "trend": "Unknown",
            "forecasts": [],
        }

    feat_df = train_res["feat_df"]
    prices_history = list(feat_df["modal_price"].astype(float).values)
    last_date = pd.to_datetime(feat_df["price_date"].max()).date()
    last_arrival = float(feat_df["arrival_clean"].iloc[-1]) if "arrival_clean" in feat_df.columns else 0.0
    latest_actual_price = float(prices_history[-1])
    mae_score = train_res["mae_score"]
    spread = max(train_res.get("residual_std", mae_score), latest_actual_price * 0.025)

    forecasts = []

    if train_res["status"] == "moving_average_baseline":
        # Iterative moving-average baseline forecast
        running_prices = list(prices_history)
        for step in range(1, horizon_days + 1):
            target_dt = last_date + timedelta(days=step)
            pred_val = float(np.mean(running_prices[-7:]))
            step_spread = spread * (1.0 + 0.1 * (step - 1))
            forecasts.append(
                {
                    "target_date": target_dt.isoformat(),
                    "predicted_price": round(pred_val, 2),
                    "lower_price": round(max(0.0, pred_val - step_spread), 2),
                    "upper_price": round(pred_val + step_spread, 2),
                }
            )
            running_prices.append(pred_val)
    else:
        # RandomForestRegressor iterative multi-step prediction
        model = train_res["model"]
        running_prices = list(prices_history)
        for step in range(1, horizon_days + 1):
            target_dt = last_date + timedelta(days=step)
            prev_1d = running_prices[-1]
            prev_3d = running_prices[-3] if len(running_prices) >= 3 else running_prices[0]
            ma_7d = float(np.mean(running_prices[-7:]))
            ma_30d = float(np.mean(running_prices[-30:]))

            X_next = pd.DataFrame(
                [
                    {
                        "prev_1d": prev_1d,
                        "prev_3d": prev_3d,
                        "ma_7d": ma_7d,
                        "ma_30d": ma_30d,
                        "month": target_dt.month,
                        "dayofweek": target_dt.weekday(),
                        "prev_arrival": last_arrival,
                    }
                ],
                columns=FEATURE_COLS,
            )
            pred_val = float(model.predict(X_next)[0])
            step_spread = spread * (1.0 + 0.12 * (step - 1))
            forecasts.append(
                {
                    "target_date": target_dt.isoformat(),
                    "predicted_price": round(pred_val, 2),
                    "lower_price": round(max(0.0, pred_val - step_spread), 2),
                    "upper_price": round(pred_val + step_spread, 2),
                }
            )
            running_prices.append(pred_val)

    final_pred = forecasts[-1]["predicted_price"]
    pct_diff = ((final_pred - latest_actual_price) / latest_actual_price) * 100.0 if latest_actual_price > 0 else 0.0
    if pct_diff >= 1.5:
        trend = "Upward"
    elif pct_diff <= -1.5:
        trend = "Downward"
    else:
        trend = "Stable"

    return {
        "can_forecast": True,
        "message": "Forecast generated using validated historical time-series data.",
        "observations": train_res["observations"],
        "model_name": train_res["model_name"],
        "mae_score": mae_score,
        "latest_actual_price": round(latest_actual_price, 2),
        "latest_actual_date": last_date.isoformat(),
        "trend": trend,
        "expected_change_percent": round(pct_diff, 2),
        "forecasts": forecasts,
    }
