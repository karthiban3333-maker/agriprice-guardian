from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import desc, asc

from app.core.security import require_farmer
from app.database import get_db
from app.models.models import (
    Profile,
    FarmerCrop,
    Crop,
    Mandi,
    MarketPrice,
    PriceAlert,
    Notification,
)
from app.services.geo import haversine_km, estimate_default_transport_cost

router = APIRouter(prefix="/api/farmer", tags=["Farmer Dashboard"])


@router.get("/overview")
def get_farmer_overview(
    current_user: Profile = Depends(require_farmer),
    db: Session = Depends(get_db),
):
    lat = current_user.latitude or 11.0168
    lng = current_user.longitude or 76.9558

    farmer_crops = (
        db.query(FarmerCrop, Crop)
        .join(Crop, FarmerCrop.crop_id == Crop.id)
        .filter(FarmerCrop.user_id == current_user.id)
        .all()
    )

    selected_crops_data = []
    latest_crop_prices = []
    opportunity_cards = []

    active_mandis = db.query(Mandi).filter(Mandi.is_active.is_(True)).all()
    nearby_mandis = []
    for m in active_mandis:
        dist = haversine_km(lat, lng, m.latitude, m.longitude)
        if dist <= 120.0:
            nearby_mandis.append((m, dist))
    nearby_mandis.sort(key=lambda x: x[1])

    best_overall_market = None

    for fc, crop in farmer_crops:
        selected_crops_data.append(
            {
                "farmer_crop_id": fc.id,
                "crop_id": crop.id,
                "name": crop.name,
                "name_ta": crop.name_ta,
                "variety": crop.variety,
                "expected_quantity": fc.expected_quantity,
            }
        )

        # Find best net-return market for this crop
        crop_markets = []
        for m, dist in nearby_mandis:
            latest_mp = (
                db.query(MarketPrice)
                .filter(
                    MarketPrice.crop_id == crop.id,
                    MarketPrice.mandi_id == m.id,
                    MarketPrice.verification_status == "verified",
                )
                .order_by(desc(MarketPrice.price_date))
                .first()
            )
            if not latest_mp:
                continue

            est_transport = estimate_default_transport_cost(dist)
            est_other = 25.0
            net_per_qtl = round(latest_mp.modal_price - est_transport - est_other, 2)
            net_total = round(net_per_qtl * fc.expected_quantity, 2)

            crop_markets.append(
                {
                    "crop_id": crop.id,
                    "crop_name": crop.name,
                    "crop_name_ta": crop.name_ta,
                    "mandi_id": m.id,
                    "mandi_name": m.name,
                    "district": m.district,
                    "distance_km": dist,
                    "modal_price": latest_mp.modal_price,
                    "price_date": latest_mp.price_date.isoformat(),
                    "source": latest_mp.source,
                    "net_per_quintal": net_per_qtl,
                    "estimated_net_return": net_total,
                    "expected_quantity": fc.expected_quantity,
                }
            )

        if crop_markets:
            crop_markets.sort(key=lambda x: x["estimated_net_return"], reverse=True)
            best_for_crop = crop_markets[0]
            latest_crop_prices.append(best_for_crop)
            opportunity_cards.append(
                {
                    "crop_name": crop.name,
                    "crop_name_ta": crop.name_ta,
                    "best_mandi": best_for_crop["mandi_name"],
                    "modal_price": best_for_crop["modal_price"],
                    "net_per_quintal": best_for_crop["net_per_quintal"],
                    "estimated_net_return": best_for_crop["estimated_net_return"],
                    "distance_km": best_for_crop["distance_km"],
                    "price_date": best_for_crop["price_date"],
                    "source": best_for_crop["source"],
                }
            )
            if best_overall_market is None or best_for_crop["estimated_net_return"] > best_overall_market["estimated_net_return"]:
                best_overall_market = best_for_crop

    # Historical price chart for the farmer's primary crop (last 21 days averaged or best mandi)
    chart_crop = farmer_crops[0][1] if farmer_crops else db.query(Crop).filter(Crop.is_active.is_(True)).first()
    historical_chart = []
    if chart_crop:
        chart_mandi_id = best_overall_market["mandi_id"] if best_overall_market else (nearby_mandis[0][0].id if nearby_mandis else None)
        if chart_mandi_id:
            hist_rows = (
                db.query(MarketPrice)
                .filter(
                    MarketPrice.crop_id == chart_crop.id,
                    MarketPrice.mandi_id == chart_mandi_id,
                    MarketPrice.verification_status == "verified",
                )
                .order_by(asc(MarketPrice.price_date))
                .all()
            )[-21:]
            historical_chart = [
                {
                    "date": r.price_date.isoformat(),
                    "modal_price": r.modal_price,
                    "min_price": r.min_price,
                    "max_price": r.max_price,
                }
                for r in hist_rows
            ]

    active_alerts_count = (
        db.query(PriceAlert)
        .filter(PriceAlert.user_id == current_user.id, PriceAlert.is_active.is_(True))
        .count()
    )

    recent_notifications = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(desc(Notification.created_at))
        .limit(5)
        .all()
    )

    unread_notifications_count = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id, Notification.status == "unread")
        .count()
    )

    # Map markers for overview map
    map_markers = []
    primary_crop_id = chart_crop.id if chart_crop else None
    for m, dist in nearby_mandis[:8]:
        mp = None
        if primary_crop_id:
            mp = (
                db.query(MarketPrice)
                .filter(
                    MarketPrice.crop_id == primary_crop_id,
                    MarketPrice.mandi_id == m.id,
                    MarketPrice.verification_status == "verified",
                )
                .order_by(desc(MarketPrice.price_date))
                .first()
            )
        is_best = best_overall_market and best_overall_market["mandi_id"] == m.id
        map_markers.append(
            {
                "id": m.id,
                "name": m.name,
                "district": m.district,
                "latitude": m.latitude,
                "longitude": m.longitude,
                "distance_km": dist,
                "modal_price": mp.modal_price if mp else None,
                "is_best": bool(is_best),
            }
        )

    return {
        "farmer": {
            "id": current_user.id,
            "full_name": current_user.full_name,
            "district": current_user.district,
            "village": current_user.village,
            "latitude": lat,
            "longitude": lng,
            "preferred_language": current_user.preferred_language,
        },
        "selected_crops": selected_crops_data,
        "latest_crop_prices": latest_crop_prices,
        "best_net_return_market": best_overall_market,
        "nearby_mandis_count": len(nearby_mandis),
        "active_alerts_count": active_alerts_count,
        "unread_notifications_count": unread_notifications_count,
        "recent_notifications": [
            {
                "id": n.id,
                "title": n.title,
                "message": n.message,
                "crop_name": n.crop_name,
                "mandi_name": n.mandi_name,
                "triggered_price": n.triggered_price,
                "status": n.status,
                "created_at": n.created_at.isoformat(),
            }
            for n in recent_notifications
        ],
        "chart_crop_name": chart_crop.name if chart_crop else None,
        "historical_chart": historical_chart,
        "nearby_map_markers": map_markers,
        "opportunity_cards": opportunity_cards,
    }
