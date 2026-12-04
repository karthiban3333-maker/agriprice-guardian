import io
from datetime import datetime, date
from typing import Dict, Any, List
import pandas as pd
from sqlalchemy.orm import Session

from app.models.models import Crop, Mandi, MarketPrice, DataImport
from app.services.alert_engine import evaluate_alerts_for_price


CROP_SYNONYMS = {
    "tomato": "Tomato",
    "tomatoes": "Tomato",
    "onion": "Onion",
    "onions": "Onion",
    "shallot": "Onion",
    "bellary onion": "Onion",
    "banana": "Banana",
    "bananas": "Banana",
    "paddy": "Paddy",
    "paddy(dhan)(common)": "Paddy",
    "rice": "Paddy",
}


def normalize_crop_name(raw: str) -> str:
    cleaned = str(raw or "").strip()
    return CROP_SYNONYMS.get(cleaned.lower(), cleaned)


def normalize_mandi_name(raw: str) -> str:
    return " ".join(str(raw or "").strip().split())


def import_prices_from_csv(
    db: Session,
    file_bytes: bytes,
    file_name: str,
    imported_by_id: str,
    default_source: str = "Admin CSV Import",
) -> Dict[str, Any]:
    """
    Parse, validate, normalize, deduplicate, anomaly-check, and store market prices from CSV.
    Never silently overwrites existing records.
    """
    try:
        df = pd.read_csv(io.BytesIO(file_bytes))
    except Exception as exc:
        raise ValueError(f"Unable to parse CSV file: {exc}")

    # Normalize column headers
    df.columns = [str(c).strip().lower().replace(" ", "_") for c in df.columns]

    required_cols = {"crop", "mandi", "min_price", "max_price", "modal_price", "price_date"}
    missing_cols = required_cols - set(df.columns)
    if missing_cols:
        raise ValueError(f"Missing required CSV columns: {', '.join(sorted(missing_cols))}")

    crops_by_lower = {c.name.lower(): c for c in db.query(Crop).all()}
    mandis_by_lower = {m.name.lower(): m for m in db.query(Mandi).all()}

    total_rows = int(len(df))
    records_imported = 0
    records_rejected = 0
    duplicate_records = 0
    verification_required = 0
    rejected_details: List[Dict[str, Any]] = []
    alerts_triggered_count = 0

    for idx, row in df.iterrows():
        row_num = int(idx) + 2  # CSV line number (header = 1)
        try:
            crop_name = normalize_crop_name(row.get("crop"))
            mandi_name = normalize_mandi_name(row.get("mandi"))

            crop_obj = crops_by_lower.get(crop_name.lower())
            if not crop_obj:
                records_rejected += 1
                rejected_details.append({"row": row_num, "reason": f"Unknown crop '{crop_name}'"})
                continue

            mandi_obj = mandis_by_lower.get(mandi_name.lower())
            if not mandi_obj:
                # Try partial match within district if provided
                district_val = str(row.get("district", "")).strip().lower()
                mandi_obj = next(
                    (
                        m
                        for k, m in mandis_by_lower.items()
                        if mandi_name.lower() in k and (not district_val or m.district.lower() == district_val)
                    ),
                    None,
                )
            if not mandi_obj:
                records_rejected += 1
                rejected_details.append({"row": row_num, "reason": f"Unknown mandi '{mandi_name}'"})
                continue

            # Clean numeric prices
            min_p = pd.to_numeric(row.get("min_price"), errors="coerce")
            max_p = pd.to_numeric(row.get("max_price"), errors="coerce")
            modal_p = pd.to_numeric(row.get("modal_price"), errors="coerce")
            arr_q = pd.to_numeric(row.get("arrival_quantity"), errors="coerce") if "arrival_quantity" in df.columns else None

            if pd.isna(min_p) or pd.isna(max_p) or pd.isna(modal_p):
                records_rejected += 1
                rejected_details.append({"row": row_num, "reason": "Invalid or missing numeric price values"})
                continue

            min_p, max_p, modal_p = float(min_p), float(max_p), float(modal_p)
            if min_p <= 0 or max_p <= 0 or modal_p <= 0 or min_p > max_p:
                records_rejected += 1
                rejected_details.append({"row": row_num, "reason": "Price bounds invalid (min <= max and > 0 required)"})
                continue

            arrival_val = None if (arr_q is None or pd.isna(arr_q)) else max(0.0, float(arr_q))

            # Validate date
            parsed_date = pd.to_datetime(row.get("price_date"), errors="coerce")
            if pd.isna(parsed_date):
                records_rejected += 1
                rejected_details.append({"row": row_num, "reason": f"Invalid price_date '{row.get('price_date')}'"})
                continue
            price_dt: date = parsed_date.date()

            variety = str(row.get("variety") or crop_obj.variety or "Local").strip()
            if variety.lower() == "nan" or not variety:
                variety = crop_obj.variety

            source = str(row.get("source") or default_source).strip()
            if source.lower() == "nan" or not source:
                source = default_source

            # Check duplicate (never silently overwrite!)
            dup = (
                db.query(MarketPrice)
                .filter(
                    MarketPrice.crop_id == crop_obj.id,
                    MarketPrice.mandi_id == mandi_obj.id,
                    MarketPrice.variety == variety,
                    MarketPrice.price_date == price_dt,
                    MarketPrice.source == source,
                )
                .first()
            )
            if dup:
                duplicate_records += 1
                continue

            # Detect unusual prices compared to historical average for this crop + mandi
            recent_rows = (
                db.query(MarketPrice.modal_price)
                .filter(
                    MarketPrice.crop_id == crop_obj.id,
                    MarketPrice.mandi_id == mandi_obj.id,
                    MarketPrice.verification_status == "verified",
                )
                .limit(30)
                .all()
            )
            ver_status = "verified"
            audit_note = None
            if modal_p < min_p or modal_p > max_p:
                ver_status = "pending"
                audit_note = "Modal price falls outside [min_price, max_price] range."
            elif len(recent_rows) >= 5:
                avg_hist = sum(r[0] for r in recent_rows) / len(recent_rows)
                if avg_hist > 0 and abs(modal_p - avg_hist) / avg_hist > 0.40:
                    ver_status = "pending"
                    audit_note = f"Unusual price deviation (>40% from historical avg ₹{avg_hist:,.0f}/qtl). Needs admin review."

            if ver_status == "pending":
                verification_required += 1

            data_cat = "demo" if "demo" in source.lower() else ("recent" if (date.today() - price_dt).days <= 3 else "historical")

            mp = MarketPrice(
                crop_id=crop_obj.id,
                mandi_id=mandi_obj.id,
                variety=variety,
                min_price=round(min_p, 2),
                max_price=round(max_p, 2),
                modal_price=round(modal_p, 2),
                arrival_quantity=round(arrival_val, 2) if arrival_val is not None else None,
                price_date=price_dt,
                source=source,
                source_record_id=f"CSV-{row_num}-{price_dt.isoformat()}",
                data_category=data_cat,
                fetched_at=datetime.utcnow(),
                verification_status=ver_status,
                audit_note=audit_note,
            )
            db.add(mp)
            db.flush()
            records_imported += 1

            if ver_status == "verified":
                notifs = evaluate_alerts_for_price(db, mp)
                alerts_triggered_count += len(notifs)

        except Exception as exc:
            records_rejected += 1
            rejected_details.append({"row": row_num, "reason": str(exc)})

    import_log = DataImport(
        source=default_source,
        file_name=file_name,
        total_rows=total_rows,
        records_imported=records_imported,
        records_rejected=records_rejected,
        duplicate_records=duplicate_records,
        verification_required=verification_required,
        status="completed",
        imported_by=imported_by_id,
    )
    db.add(import_log)
    db.commit()

    return {
        "import_id": import_log.id,
        "file_name": file_name,
        "total_rows": total_rows,
        "records_imported": records_imported,
        "records_rejected": records_rejected,
        "duplicate_records": duplicate_records,
        "verification_required": verification_required,
        "alerts_triggered": alerts_triggered_count,
        "rejected_details": rejected_details[:25],
    }
