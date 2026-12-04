from datetime import datetime
from typing import List, Optional
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.models.models import PriceAlert, MarketPrice, Notification, Crop, Mandi, Profile, TransportCost
from app.services.geo import haversine_km, estimate_default_transport_cost


def evaluate_alerts_for_price(db: Session, price_record: MarketPrice) -> List[Notification]:
    """
    Evaluate all active price alerts against a newly imported or verified MarketPrice record.
    Applies strict deduplication on (user_id, alert_id, market_price_id).
    """
    if price_record.verification_status != "verified":
        return []

    crop = db.query(Crop).filter(Crop.id == price_record.crop_id).first()
    mandi = db.query(Mandi).filter(Mandi.id == price_record.mandi_id).first()
    if not crop or not mandi:
        return []

    # Matching active alerts for this crop and either this specific mandi or all markets (mandi_id is None)
    alerts = (
        db.query(PriceAlert)
        .filter(
            PriceAlert.is_active.is_(True),
            PriceAlert.crop_id == price_record.crop_id,
            (PriceAlert.mandi_id == price_record.mandi_id) | (PriceAlert.mandi_id.is_(None)),
        )
        .all()
    )

    created_notifications: List[Notification] = []

    # Fetch previous verified price for percent-rise condition
    prev_price = (
        db.query(MarketPrice)
        .filter(
            MarketPrice.crop_id == price_record.crop_id,
            MarketPrice.mandi_id == price_record.mandi_id,
            MarketPrice.verification_status == "verified",
            MarketPrice.price_date < price_record.price_date,
        )
        .order_by(desc(MarketPrice.price_date))
        .first()
    )

    for alert in alerts:
        # Check deduplication first
        existing = (
            db.query(Notification)
            .filter(
                Notification.user_id == alert.user_id,
                Notification.alert_id == alert.id,
                Notification.market_price_id == price_record.id,
            )
            .first()
        )
        if existing:
            continue

        triggered = False
        reason = ""
        modal = float(price_record.modal_price)
        target = float(alert.target_price)

        if alert.condition == "target_reached":
            if modal >= target:
                triggered = True
                reason = f"Modal price reached ₹{modal:,.0f}/qtl (target ₹{target:,.0f}/qtl)."
        elif alert.condition == "rises_above":
            if modal > target:
                triggered = True
                reason = f"Modal price rose above ₹{target:,.0f}/qtl to ₹{modal:,.0f}/qtl."
        elif alert.condition == "drops_below":
            if modal < target:
                triggered = True
                reason = f"Modal price dropped below ₹{target:,.0f}/qtl to ₹{modal:,.0f}/qtl."
        elif alert.condition == "rises_by_percent":
            pct_threshold = float(alert.percentage_threshold or 5.0)
            if prev_price and prev_price.modal_price > 0:
                pct_change = ((modal - prev_price.modal_price) / prev_price.modal_price) * 100.0
                if pct_change >= pct_threshold:
                    triggered = True
                    reason = (
                        f"Modal price rose by {pct_change:.1f}% "
                        f"(from ₹{prev_price.modal_price:,.0f} to ₹{modal:,.0f}/qtl, threshold {pct_threshold:.1f}%)."
                    )
        elif alert.condition == "better_net_return":
            farmer = db.query(Profile).filter(Profile.id == alert.user_id).first()
            custom_tc = (
                db.query(TransportCost)
                .filter(TransportCost.user_id == alert.user_id, TransportCost.mandi_id == mandi.id)
                .first()
            )
            if custom_tc:
                tc_total = custom_tc.transport_cost_per_quintal + custom_tc.other_cost_per_quintal
            elif farmer and farmer.latitude is not None and farmer.longitude is not None:
                dist = haversine_km(farmer.latitude, farmer.longitude, mandi.latitude, mandi.longitude)
                tc_total = estimate_default_transport_cost(dist) + 25.0
            else:
                tc_total = 75.0

            est_net_per_qtl = modal - tc_total
            if est_net_per_qtl >= target:
                triggered = True
                reason = (
                    f"Estimated net return is ₹{est_net_per_qtl:,.0f}/qtl after ~₹{tc_total:,.0f} "
                    f"expenses (exceeds target ₹{target:,.0f}/qtl)."
                )

        if triggered:
            title = f"{crop.name} Price Alert — {mandi.name}"
            msg = f"{crop.name} ({price_record.variety}) at {mandi.name} on {price_record.price_date}: {reason}"
            notif = Notification(
                user_id=alert.user_id,
                alert_id=alert.id,
                market_price_id=price_record.id,
                title=title,
                message=msg,
                crop_name=crop.name,
                mandi_name=mandi.name,
                triggered_price=modal,
                status="unread",
                sent_at=datetime.utcnow(),
                created_at=datetime.utcnow(),
            )
            db.add(notif)
            created_notifications.append(notif)

    if created_notifications:
        db.commit()
        for n in created_notifications:
            db.refresh(n)

    return created_notifications
