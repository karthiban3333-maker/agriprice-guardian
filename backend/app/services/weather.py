import json
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional
import httpx
from sqlalchemy.orm import Session

from app.models.models import Mandi, WeatherCache

CACHE_TTL_SECONDS = 3 * 3600  # 3 hours

# Configurable risk rule thresholds
RAIN_PROB_HIGH = 70.0
RAIN_PROB_MEDIUM = 40.0
PRECIP_SUM_HIGH = 15.0
PRECIP_SUM_MEDIUM = 5.0
TEMP_MAX_HIGH = 40.0
TEMP_MAX_MEDIUM = 37.0

WEATHER_RULE_DESCRIPTION = (
    f"High risk: rain prob >= {RAIN_PROB_HIGH:.0f}% or rain >= {PRECIP_SUM_HIGH:.0f}mm or temp >= {TEMP_MAX_HIGH:.0f}°C; "
    f"Medium risk: rain prob >= {RAIN_PROB_MEDIUM:.0f}% or rain >= {PRECIP_SUM_MEDIUM:.0f}mm or temp >= {TEMP_MAX_MEDIUM:.0f}°C; "
    f"Low risk otherwise."
)

# In-memory fast cache keyed by mandi_id
_MEMORY_WEATHER_CACHE: Dict[str, Dict[str, Any]] = {}


def assess_day_risk(day_entry: Dict[str, Any]) -> Dict[str, Any]:
    prob = float(day_entry.get("precipitation_probability_max") or 0.0)
    precip = float(day_entry.get("precipitation_sum") or 0.0)
    tmax = float(day_entry.get("temperature_2m_max") or 0.0)

    if prob >= RAIN_PROB_HIGH or precip >= PRECIP_SUM_HIGH or tmax >= TEMP_MAX_HIGH:
        level = "High"
        penalty_pct = 0.025
    elif prob >= RAIN_PROB_MEDIUM or precip >= PRECIP_SUM_MEDIUM or tmax >= TEMP_MAX_MEDIUM:
        level = "Medium"
        penalty_pct = 0.01
    else:
        level = "Low"
        penalty_pct = 0.0

    return {
        "risk_level": level,
        "penalty_pct": penalty_pct,
        "precip_prob": prob,
        "precip_sum": precip,
        "temp_max": tmax,
    }


def _fetch_open_meteo(lat: float, lng: float) -> Optional[List[Dict[str, Any]]]:
    url = "https://api.open-meteo.com/v1/forecast"
    params = {
        "latitude": lat,
        "longitude": lng,
        "daily": "precipitation_probability_max,precipitation_sum,temperature_2m_max",
        "timezone": "auto",
        "forecast_days": 7,
    }
    try:
        with httpx.Client(timeout=4.0) as client:
            resp = client.get(url, params=params)
            resp.raise_for_status()
            data = resp.json()
        daily = data.get("daily", {})
        dates = daily.get("time", [])
        probs = daily.get("precipitation_probability_max", [])
        sums = daily.get("precipitation_sum", [])
        temps = daily.get("temperature_2m_max", [])

        parsed = []
        for idx, dt_str in enumerate(dates):
            entry = {
                "date": dt_str,
                "precipitation_probability_max": probs[idx] if idx < len(probs) else 0,
                "precipitation_sum": sums[idx] if idx < len(sums) else 0,
                "temperature_2m_max": temps[idx] if idx < len(temps) else None,
            }
            entry["risk_level"] = assess_day_risk(entry)["risk_level"]
            parsed.append(entry)
        return parsed
    except Exception:
        return None


def get_mandi_weather(db: Session, mandi: Mandi) -> Dict[str, Any]:
    now = datetime.utcnow()
    cutoff = now - timedelta(seconds=CACHE_TTL_SECONDS)

    # 1. Check in-memory cache
    mem_hit = _MEMORY_WEATHER_CACHE.get(mandi.id)
    if mem_hit and mem_hit["fetched_at_dt"] >= cutoff:
        return {**mem_hit["response"], "cached": True}

    # 2. Check DB cache
    db_row = db.query(WeatherCache).filter(WeatherCache.mandi_id == mandi.id).first()
    if db_row and db_row.fetched_at >= cutoff:
        try:
            daily_list = json.loads(db_row.payload_json)
            resp = _build_weather_response(mandi, daily_list, db_row.fetched_at, cached=True)
            _MEMORY_WEATHER_CACHE[mandi.id] = {"fetched_at_dt": db_row.fetched_at, "response": resp}
            return resp
        except Exception:
            pass

    # 3. Fetch fresh Open-Meteo data (no API key)
    daily_list = _fetch_open_meteo(mandi.latitude, mandi.longitude)
    if daily_list is None:
        # Graceful degradation: never fabricate weather
        return {
            "mandi_id": mandi.id,
            "mandi_name": mandi.name,
            "available": False,
            "cached": False,
            "fetched_at": None,
            "risk_level": "Unavailable",
            "rule_used": WEATHER_RULE_DESCRIPTION,
            "summary": "Weather data unavailable",
            "daily": [],
        }

    if db_row:
        db_row.payload_json = json.dumps(daily_list)
        db_row.fetched_at = now
    else:
        db.add(WeatherCache(mandi_id=mandi.id, payload_json=json.dumps(daily_list), fetched_at=now))
    db.commit()

    resp = _build_weather_response(mandi, daily_list, now, cached=False)
    _MEMORY_WEATHER_CACHE[mandi.id] = {"fetched_at_dt": now, "response": resp}
    return resp


def _build_weather_response(
    mandi: Mandi, daily_list: List[Dict[str, Any]], fetched_at: datetime, cached: bool
) -> Dict[str, Any]:
    overall_rank = {"Low": 0, "Medium": 1, "High": 2}
    top_risk = "Low"
    max_prob = 0.0
    max_precip = 0.0
    for d in daily_list[:3]:  # Immediate 3-day transit window
        r = assess_day_risk(d)
        if overall_rank[r["risk_level"]] > overall_rank[top_risk]:
            top_risk = r["risk_level"]
        max_prob = max(max_prob, r["precip_prob"])
        max_precip = max(max_precip, r["precip_sum"])

    today_entry = daily_list[0] if daily_list else {}
    summary = (
        f"Next 3d max rain prob {max_prob:.0f}% ({max_precip:.1f} mm), "
        f"today max {today_entry.get('temperature_2m_max', '—')}°C — {top_risk} risk."
    )

    return {
        "mandi_id": mandi.id,
        "mandi_name": mandi.name,
        "available": True,
        "cached": cached,
        "fetched_at": fetched_at.isoformat(),
        "risk_level": top_risk,
        "rule_used": WEATHER_RULE_DESCRIPTION,
        "summary": summary,
        "daily": daily_list,
    }


def make_advisor_weather_fn(db: Session, base_price_hint: float = 2500.0):
    cache_by_mandi: Dict[str, Dict[str, Any]] = {}

    def _fn(mandi: Mandi, hold_day: int) -> Dict[str, Any]:
        if mandi.id not in cache_by_mandi:
            cache_by_mandi[mandi.id] = get_mandi_weather(db, mandi)
        w = cache_by_mandi[mandi.id]
        if not w.get("available") or not w.get("daily"):
            return {
                "risk_level": "Unavailable",
                "penalty_per_quintal": 0.0,
                "summary": "Weather data unavailable (no weather penalty applied).",
            }
        daily = w["daily"]
        day_idx = min(hold_day, len(daily) - 1)
        assessed = assess_day_risk(daily[day_idx])
        penalty = round(base_price_hint * assessed["penalty_pct"], 2)
        day_label = "today" if hold_day == 0 else f"day {hold_day}"
        if assessed["risk_level"] in ("Medium", "High"):
            summary = (
                f"{assessed['risk_level']} weather risk on {day_label} near {mandi.name} "
                f"(rain prob {assessed['precip_prob']:.0f}%, {assessed['precip_sum']:.1f} mm, max {assessed['temp_max']:.1f}°C)."
            )
        else:
            summary = f"Low weather risk on {day_label} near {mandi.name} ({assessed['precip_prob']:.0f}% rain prob)."
        return {
            "risk_level": assessed["risk_level"],
            "penalty_per_quintal": penalty,
            "summary": summary,
        }

    return _fn
