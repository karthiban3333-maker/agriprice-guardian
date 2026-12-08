from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.database import get_db
from app.models.models import Mandi, MarketPrice, Crop
from app.schemas.schemas import MandiOut
from app.services.geo import haversine_km, estimate_default_transport_cost
from app.services.weather import get_mandi_weather
from ml.anomaly_detection import analyze_market_glut

router = APIRouter(prefix="/api/mandis", tags=["Mandis"])


@router.get("", response_model=List[MandiOut])
def list_mandis(
    district: Optional[str] = None,
    include_inactive: bool = False,
    db: Session = Depends(get_db),
):
    q = db.query(Mandi)
    if not include_inactive:
        q = q.filter(Mandi.is_active.is_(True))
    if district:
        q = q.filter(Mandi.district.ilike(f"%{district}%"))
    return q.order_by(Mandi.district.asc(), Mandi.name.asc()).all()


@router.get("/nearby")
def get_nearby_mandis(
    lat: float = Query(11.0168, description="Farmer latitude"),
    lng: float = Query(76.9558, description="Farmer longitude"),
    crop_id: Optional[str] = Query(None, description="Optional crop ID filter"),
    max_distance_km: float = Query(150.0, ge=1.0, le=1000.0),
    quantity: float = Query(10.0, gt=0.0),
    db: Session = Depends(get_db),
):
    mandis = db.query(Mandi).filter(Mandi.is_active.is_(True)).all()
    crop_obj = db.query(Crop).filter(Crop.id == crop_id).first() if crop_id else None

    results = []
    for m in mandis:
        dist_km = haversine_km(lat, lng, m.latitude, m.longitude)
        if dist_km > max_distance_km:
            continue

        price_q = db.query(MarketPrice).filter(
            MarketPrice.mandi_id == m.id,
            MarketPrice.verification_status == "verified",
        )
        if crop_id:
            price_q = price_q.filter(MarketPrice.crop_id == crop_id)

        latest_price = price_q.order_by(desc(MarketPrice.price_date)).first()

        est_transport_per_qtl = estimate_default_transport_cost(dist_km)
        est_other_per_qtl = 25.0
        est_net_per_qtl = None
        est_total_net_return = None
        oversupply_warning = False
        anomaly_status = "Normal"

        if latest_price:
            est_net_per_qtl = round(latest_price.modal_price - est_transport_per_qtl - est_other_per_qtl, 2)
            est_total_net_return = round(est_net_per_qtl * quantity, 2)

            # Quick glut check for selected crop + mandi
            target_crop_id = crop_id or latest_price.crop_id
            hist_rows = (
                db.query(MarketPrice)
                .filter(
                    MarketPrice.crop_id == target_crop_id,
                    MarketPrice.mandi_id == m.id,
                    MarketPrice.verification_status == "verified",
                )
                .order_by(MarketPrice.price_date.asc())
                .all()
            )
            if len(hist_rows) >= 10:
                glut_res = analyze_market_glut(
                    [
                        {
                            "price_date": r.price_date,
                            "modal_price": r.modal_price,
                            "arrival_quantity": r.arrival_quantity,
                        }
                        for r in hist_rows
                    ]
                )
                oversupply_warning = glut_res["is_oversupply_warning"]
                anomaly_status = glut_res["status"]

            p_crop = crop_obj or db.query(Crop).filter(Crop.id == latest_price.crop_id).first()
            crop_name = p_crop.name if p_crop else "Crop"
        else:
            crop_name = crop_obj.name if crop_obj else None

        weather_info = get_mandi_weather(db, m)

        results.append(
            {
                "id": m.id,
                "name": m.name,
                "name_ta": m.name_ta,
                "district": m.district,
                "state": m.state,
                "latitude": m.latitude,
                "longitude": m.longitude,
                "market_type": m.market_type,
                "contact_phone": m.contact_phone,
                "straight_line_distance_km": dist_km,
                "crop_id": latest_price.crop_id if latest_price else crop_id,
                "crop_name": crop_name,
                "modal_price": latest_price.modal_price if latest_price else None,
                "min_price": latest_price.min_price if latest_price else None,
                "max_price": latest_price.max_price if latest_price else None,
                "price_date": latest_price.price_date.isoformat() if latest_price else None,
                "source": latest_price.source if latest_price else None,
                "data_category": latest_price.data_category if latest_price else None,
                "estimated_transport_per_quintal": est_transport_per_qtl,
                "estimated_other_cost_per_quintal": est_other_per_qtl,
                "estimated_net_per_quintal": est_net_per_qtl,
                "estimated_total_net_return": est_total_net_return,
                "oversupply_warning": oversupply_warning,
                "anomaly_status": anomaly_status,
                "weather_risk": weather_info["risk_level"],
                "weather_available": weather_info["available"],
                "weather_summary": weather_info["summary"],
                "is_best_net_return": False,
                "marker_color": "grey",
                "marker_label": "No Data",
            }
        )

    # Assign green/yellow/red/grey marker states based on net return & oversupply
    priced_items = [r for r in results if r["estimated_net_per_quintal"] is not None]
    if priced_items:
        priced_sorted = sorted(priced_items, key=lambda x: x["estimated_net_per_quintal"], reverse=True)
        best_id = priced_sorted[0]["id"]
        net_values = [x["estimated_net_per_quintal"] for x in priced_sorted]
        median_net = net_values[len(net_values) // 2]

        for r in results:
            if r["estimated_net_per_quintal"] is None:
                r["marker_color"] = "grey"
                r["marker_label"] = "No Recent Price"
            elif r["id"] == best_id:
                r["is_best_net_return"] = True
                r["marker_color"] = "green"
                r["marker_label"] = "Best Net Return"
            elif r["oversupply_warning"] or r["estimated_net_per_quintal"] < median_net:
                r["marker_color"] = "red"
                r["marker_label"] = "Oversupply Risk" if r["oversupply_warning"] else "Lower Net Return"
            else:
                r["marker_color"] = "yellow"
                r["marker_label"] = "Competitive"

    results.sort(
        key=lambda x: (
            -(x["estimated_net_per_quintal"] if x["estimated_net_per_quintal"] is not None else -1e9),
            x["straight_line_distance_km"],
        )
    )

    return {
        "farmer_location": {"latitude": lat, "longitude": lng},
        "distance_note": "Straight-line Haversine distance (km). Not live road-route distance.",
        "count": len(results),
        "mandis": results,
    }


@router.get("/{id}")
def get_mandi_detail(id: str, db: Session = Depends(get_db)):
    mandi = db.query(Mandi).filter(Mandi.id == id).first()
    if not mandi:
        raise HTTPException(status_code=404, detail="Mandi not found.")

    latest_prices = (
        db.query(MarketPrice, Crop)
        .join(Crop, MarketPrice.crop_id == Crop.id)
        .filter(MarketPrice.mandi_id == id, MarketPrice.verification_status == "verified")
        .order_by(desc(MarketPrice.price_date))
        .limit(20)
        .all()
    )

    seen_crops = set()
    recent_by_crop = []
    for mp, c in latest_prices:
        if c.id in seen_crops:
            continue
        seen_crops.add(c.id)
        recent_by_crop.append(
            {
                "crop_id": c.id,
                "crop_name": c.name,
                "crop_name_ta": c.name_ta,
                "variety": mp.variety,
                "min_price": mp.min_price,
                "max_price": mp.max_price,
                "modal_price": mp.modal_price,
                "arrival_quantity": mp.arrival_quantity,
                "price_date": mp.price_date.isoformat(),
                "source": mp.source,
                "data_category": mp.data_category,
            }
        )

    return {
        "mandi": MandiOut.model_validate(mandi),
        "latest_prices": recent_by_crop,
    }
