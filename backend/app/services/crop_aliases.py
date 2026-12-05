from typing import Optional
from sqlalchemy.orm import Session

from app.models.models import Crop
from app.services.csv_importer import normalize_crop_name

# Bidirectional Tamil <-> English canonical aliases for common Tamil Nadu mandi crops
TAMIL_ENGLISH_CROP_ALIASES = {
    "தக்காளி": "tomato",
    "thakkali": "tomato",
    "tomato": "tomato",
    "tomatoes": "tomato",
    "வெங்காயம்": "onion",
    "சின்ன வெங்காயம்": "onion",
    "பெரிய வெங்காயம்": "onion",
    "vengayam": "onion",
    "onion": "onion",
    "onions": "onion",
    "வாழை": "banana",
    "வாழைப்பழம்": "banana",
    "vazhai": "banana",
    "banana": "banana",
    "plantain": "banana",
    "நெல்": "paddy",
    "அரிசி": "paddy",
    "nel": "paddy",
    "paddy": "paddy",
    "rice": "paddy",
    "உருளைக்கிழங்கு": "potato",
    "potato": "potato",
    "கத்திரிக்காய்": "brinjal",
    "brinjal": "brinjal",
    "eggplant": "brinjal",
    "தேங்காய்": "coconut",
    "coconut": "coconut",
    "மஞ்சள்": "turmeric",
    "turmeric": "turmeric",
    "மிளகாய்": "green chilli",
    "green chilli": "green chilli",
    "chilli": "green chilli",
    "கரும்பு": "sugarcane",
    "sugarcane": "sugarcane",
    "நிலக்கடலை": "groundnut",
    "groundnut": "groundnut",
    "மக்காச்சோளம்": "maize",
    "maize": "maize",
    "பருத்தி": "cotton",
    "cotton": "cotton",
}

CANONICAL_TAMIL_NAMES = {
    "tomato": "தக்காளி",
    "onion": "வெங்காயம்",
    "banana": "வாழை",
    "paddy": "நெல்",
    "potato": "உருளைக்கிழங்கு",
    "brinjal": "கத்திரிக்காய்",
    "coconut": "தேங்காய்",
    "turmeric": "மஞ்சள்",
    "green chilli": "மிளகாய்",
    "sugarcane": "கரும்பு",
    "groundnut": "நிலக்கடலை",
    "maize": "மக்காச்சோளம்",
    "cotton": "பருத்தி",
}


def canonical_crop_key(raw: str) -> str:
    cleaned = (raw or "").strip().lower()
    if not cleaned:
        return ""
    if cleaned in TAMIL_ENGLISH_CROP_ALIASES:
        return TAMIL_ENGLISH_CROP_ALIASES[cleaned]
    en_norm = normalize_crop_name(cleaned).lower()
    return TAMIL_ENGLISH_CROP_ALIASES.get(en_norm, en_norm)


def find_existing_crop_by_alias(db: Session, raw_name: str, variety: Optional[str] = None) -> Optional[Crop]:
    key = canonical_crop_key(raw_name)
    if not key:
        return None
    crops = db.query(Crop).all()
    matches = []
    for c in crops:
        c_key = canonical_crop_key(c.name)
        ta_key = canonical_crop_key(c.name_ta or "")
        if key in (c_key, ta_key) or key in (c.name or "").strip().lower() or (c.name_ta and key == c.name_ta.strip().lower()):
            matches.append(c)
    if not matches:
        return None
    if variety:
        v_clean = variety.strip().lower()
        for m in matches:
            if (m.variety or "").strip().lower() == v_clean:
                return m
    return matches[0]
