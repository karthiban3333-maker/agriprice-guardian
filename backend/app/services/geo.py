import math


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate straight-line great-circle distance in kilometers between two GPS points."""
    r = 6371.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return round(r * c, 2)


def estimate_default_transport_cost(distance_km: float) -> float:
    """
    Deterministic baseline estimate (INR per quintal) based on straight-line distance.
    Base loading/local haulage ₹30 + ₹2.50 per km per quintal.
    Clearly labeled as an estimate in UI.
    """
    return round(30.0 + (distance_km * 2.5), 2)
