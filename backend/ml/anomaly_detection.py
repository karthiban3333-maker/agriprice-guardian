from typing import List, Dict, Any
import numpy as np
import pandas as pd


def analyze_market_glut(records: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Analyze historical vs recent arrival quantities and modal prices using Z-scores.
    Does not automatically declare oversupply from a single isolated spike without
    corroborating price decline or sustained multi-day arrival surge.
    """
    if not records:
        return {
            "status": "Insufficient Data",
            "is_oversupply_warning": False,
            "hist_avg_arrivals": None,
            "latest_arrivals": None,
            "hist_avg_price": None,
            "latest_price": None,
            "arrival_z_score": None,
            "price_z_score": None,
            "explanation": "No historical arrival and price observations available for analysis.",
        }

    df = pd.DataFrame(records)
    df["price_date"] = pd.to_datetime(df["price_date"])
    df = df.sort_values("price_date").reset_index(drop=True)
    df["arrival_quantity"] = pd.to_numeric(df["arrival_quantity"], errors="coerce")
    df["modal_price"] = pd.to_numeric(df["modal_price"], errors="coerce")

    valid = df.dropna(subset=["arrival_quantity", "modal_price"]).reset_index(drop=True)
    if len(valid) < 10:
        latest_price = float(df["modal_price"].iloc[-1]) if not df["modal_price"].dropna().empty else None
        latest_arr = float(valid["arrival_quantity"].iloc[-1]) if not valid.empty else None
        return {
            "status": "Insufficient Data",
            "is_oversupply_warning": False,
            "hist_avg_arrivals": round(float(valid["arrival_quantity"].mean()), 2) if not valid.empty else None,
            "latest_arrivals": round(latest_arr, 2) if latest_arr is not None else None,
            "hist_avg_price": round(float(df["modal_price"].mean()), 2) if not df["modal_price"].dropna().empty else None,
            "latest_price": round(latest_price, 2) if latest_price is not None else None,
            "arrival_z_score": None,
            "price_z_score": None,
            "explanation": f"Only {len(valid)} arrival-paired observations found; at least 10 historical records are needed for Z-score anomaly detection.",
        }

    # Baseline: all observations prior to the latest 3 days (if >= 7 baseline rows)
    split_idx = max(7, len(valid) - 3)
    baseline = valid.iloc[:split_idx]
    recent = valid.iloc[split_idx:]

    hist_arr_mean = float(baseline["arrival_quantity"].mean())
    hist_arr_std = float(baseline["arrival_quantity"].std(ddof=1)) or 1.0

    hist_price_mean = float(baseline["modal_price"].mean())
    hist_price_std = float(baseline["modal_price"].std(ddof=1)) or 1.0

    latest_arr = float(valid["arrival_quantity"].iloc[-1])
    latest_price = float(valid["modal_price"].iloc[-1])
    recent_arr_mean = float(recent["arrival_quantity"].mean())
    recent_price_mean = float(recent["modal_price"].mean())

    arrival_z = (latest_arr - hist_arr_mean) / hist_arr_std
    recent_arrival_z = (recent_arr_mean - hist_arr_mean) / hist_arr_std
    price_z = (latest_price - hist_price_mean) / hist_price_std
    price_pct_change = ((latest_price - hist_price_mean) / hist_price_mean) * 100.0 if hist_price_mean > 0 else 0.0
    arr_pct_change = ((latest_arr - hist_arr_mean) / hist_arr_mean) * 100.0 if hist_arr_mean > 0 else 0.0

    # Require corroborated evidence (not just a single isolated outlier without price pressure)
    sustained_or_corroborated = (
        (arrival_z >= 1.5 and (price_z <= -1.2 or price_pct_change <= -10.0))
        or (recent_arrival_z >= 1.5 and recent_price_mean < hist_price_mean * 0.90)
    )

    if sustained_or_corroborated:
        status = "Potential Market Oversupply Warning"
        is_warning = True
        explanation = (
            f"Arrivals surged {arr_pct_change:+.1f}% above the historical baseline "
            f"({latest_arr:.1f} vs {hist_arr_mean:.1f} qtl avg, Z={arrival_z:+.2f}) alongside a "
            f"{price_pct_change:.1f}% price drop (₹{latest_price:,.0f} vs ₹{hist_price_mean:,.0f}/qtl avg, Z={price_z:+.2f}). "
            f"Consider checking nearby alternative mandis before dispatching."
        )
    elif arrival_z >= 1.8 and len(recent) == 1:
        status = "Arrival Spike Observed (Single Point — Monitoring)"
        is_warning = False
        explanation = (
            f"Latest arrival ({latest_arr:.1f} qtl, Z={arrival_z:+.2f}) is elevated compared to baseline ({hist_arr_mean:.1f} qtl), "
            f"but prices remain steady (₹{latest_price:,.0f}/qtl). Single-point arrival changes do not automatically indicate oversupply."
        )
    elif price_z <= -1.8:
        status = "Price Decline Watch"
        is_warning = False
        explanation = (
            f"Modal price is {abs(price_pct_change):.1f}% below historical average (₹{latest_price:,.0f} vs ₹{hist_price_mean:,.0f}/qtl, Z={price_z:+.2f}), "
            f"while arrivals ({latest_arr:.1f} qtl, Z={arrival_z:+.2f}) remain within normal range."
        )
    else:
        status = "Normal"
        is_warning = False
        explanation = (
            f"Arrivals ({latest_arr:.1f} vs {hist_arr_mean:.1f} qtl avg, Z={arrival_z:+.2f}) and "
            f"prices (₹{latest_price:,.0f} vs ₹{hist_price_mean:,.0f}/qtl avg, Z={price_z:+.2f}) are within normal market variation."
        )

    return {
        "status": status,
        "is_oversupply_warning": is_warning,
        "hist_avg_arrivals": round(hist_arr_mean, 2),
        "latest_arrivals": round(latest_arr, 2),
        "hist_avg_price": round(hist_price_mean, 2),
        "latest_price": round(latest_price, 2),
        "arrival_z_score": round(float(arrival_z), 2),
        "price_z_score": round(float(price_z), 2),
        "latest_date": valid["price_date"].iloc[-1].date().isoformat(),
        "observations": len(valid),
        "explanation": explanation,
    }
