"""
Official Government Data Integration Adapter (data.gov.in AGMARKNET).

When DATA_GOV_IN_API_KEY is configured in the backend environment, this adapter
fetches official daily market price records from data.gov.in resource
`9ef84268-d588-465a-a308-a864a43d0070`, normalizes commodity/mandi names and
units (INR per quintal), and never fabricates government API responses when
credentials are absent.
"""

from datetime import datetime
from typing import Dict, Any
import httpx
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.models import Crop, Mandi, MarketPrice, DataImport
from app.services.csv_importer import normalize_crop_name, normalize_mandi_name
from app.services.alert_engine import evaluate_alerts_for_price


async def sync_agmarknet_prices(
    db: Session,
    imported_by_id: str,
    state: str = "Tamil Nadu",
    limit: int = 100,
) -> Dict[str, Any]:
    if not settings.DATA_GOV_IN_API_KEY:
        return {
            "status": "not_configured",
            "message": (
                "Official data.gov.in API key (DATA_GOV_IN_API_KEY) is not configured. "
                "Using verified CSV import and clearly labeled Coimbatore pilot demonstration data."
            ),
            "records_imported": 0,
        }

    url = f"https://api.data.gov.in/resource/{settings.DATA_GOV_IN_RESOURCE_ID}"
    params = {
        "api-key": settings.DATA_GOV_IN_API_KEY,
        "format": "json",
        "limit": limit,
        "filters[state]": state,
    }

    async with httpx.AsyncClient(timeout=20.0) as client:
        resp = await client.get(url, params=params)
        resp.raise_for_status()
        payload = resp.json()

    records = payload.get("records", [])
    crops_by_lower = {c.name.lower(): c for c in db.query(Crop).all()}
    mandis_by_lower = {m.name.lower(): m for m in db.query(Mandi).all()}

    imported = 0
    duplicates = 0
    rejected = 0

    for rec in records:
        crop_name = normalize_crop_name(rec.get("commodity", ""))
        mandi_name = normalize_mandi_name(rec.get("market", ""))
        crop_obj = crops_by_lower.get(crop_name.lower())
        mandi_obj = mandis_by_lower.get(mandi_name.lower())

        if not crop_obj or not mandi_obj:
            rejected += 1
            continue

        try:
            min_p = float(rec.get("min_price", 0))
            max_p = float(rec.get("max_price", 0))
            modal_p = float(rec.get("modal_price", 0))
            arrival_dt = datetime.strptime(rec.get("arrival_date", ""), "%d/%m/%Y").date()
        except Exception:
            rejected += 1
            continue

        variety = str(rec.get("variety") or crop_obj.variety).strip()
        source = "data.gov.in AGMARKNET"

        exists = (
            db.query(MarketPrice)
            .filter(
                MarketPrice.crop_id == crop_obj.id,
                MarketPrice.mandi_id == mandi_obj.id,
                MarketPrice.variety == variety,
                MarketPrice.price_date == arrival_dt,
                MarketPrice.source == source,
            )
            .first()
        )
        if exists:
            duplicates += 1
            continue

        mp = MarketPrice(
            crop_id=crop_obj.id,
            mandi_id=mandi_obj.id,
            variety=variety,
            min_price=min_p,
            max_price=max_p,
            modal_price=modal_p,
            arrival_quantity=None,
            price_date=arrival_dt,
            source=source,
            data_category="official",
            fetched_at=datetime.utcnow(),
            verification_status="verified",
        )
        db.add(mp)
        db.flush()
        imported += 1
        evaluate_alerts_for_price(db, mp)

    db.add(
        DataImport(
            source="data.gov.in AGMARKNET API",
            file_name=f"agmarknet_{state.lower().replace(' ', '_')}.json",
            total_rows=len(records),
            records_imported=imported,
            records_rejected=rejected,
            duplicate_records=duplicates,
            verification_required=0,
            status="completed",
            imported_by=imported_by_id,
        )
    )
    db.commit()

    return {
        "status": "completed",
        "total_rows": len(records),
        "records_imported": imported,
        "records_rejected": rejected,
        "duplicate_records": duplicates,
    }
