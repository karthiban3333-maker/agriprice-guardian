-- ============================================================================
-- AgriPrice Guardian - Supabase Sample Seed Data (Coimbatore Pilot)
-- ============================================================================
-- Note: For local development/demo, backend/app/services/seed_data.py
-- automatically seeds all tables on startup. Use this file when initializing
-- a fresh Supabase PostgreSQL instance manually after running schema.sql.

INSERT INTO public.crops (name, name_ta, variety, unit, is_active) VALUES
  ('Tomato', 'தக்காளி', 'Hybrid', 'Quintal', TRUE),
  ('Onion', 'வெங்காயம்', 'Small (Shallot)', 'Quintal', TRUE),
  ('Banana', 'வாழை', 'Poovan', 'Quintal', TRUE),
  ('Paddy', 'நெல்', 'ADT-43', 'Quintal', TRUE)
ON CONFLICT (name, variety) DO NOTHING;

INSERT INTO public.mandis (name, name_ta, district, state, latitude, longitude, market_type, is_active) VALUES
  ('Pollachi Regulated Market', 'பொள்ளாச்சி ஒழுங்குமுறை விற்பனைக்கூடம்', 'Coimbatore', 'Tamil Nadu', 10.6589, 77.0082, 'Regulated Mandi', TRUE),
  ('Coimbatore MGR Wholesale Market', 'கோயம்புத்தூர் எம்.ஜி.ஆர் மொத்த சந்தை', 'Coimbatore', 'Tamil Nadu', 11.0124, 76.9585, 'Wholesale Market', TRUE),
  ('Mettupalayam Vegetable Market', 'மேட்டுப்பாளையம் காய்கறி சந்தை', 'Coimbatore', 'Tamil Nadu', 11.2997, 76.9350, 'Wholesale Market', TRUE),
  ('Kinathukadavu Regulated Market', 'கிணத்துக்கடவு ஒழுங்குமுறை விற்பனைக்கூடம்', 'Coimbatore', 'Tamil Nadu', 10.8226, 77.0185, 'Regulated Mandi', TRUE),
  ('Udumalpet Regulated Market', 'உடுமலைப்பேட்டை ஒழுங்குமுறை விற்பனைக்கூடம்', 'Tiruppur', 'Tamil Nadu', 10.5881, 77.2478, 'Regulated Mandi', TRUE),
  ('Tiruppur Regulated Market', 'திருப்பூர் ஒழுங்குமுறை விற்பனைக்கூடம்', 'Tiruppur', 'Tamil Nadu', 11.1085, 77.3411, 'Regulated Mandi', TRUE),
  ('Erode Regulated Market', 'ஈரோடு ஒழுங்குமுறை விற்பனைக்கூடம்', 'Erode', 'Tamil Nadu', 11.3410, 77.7172, 'Regulated Mandi', TRUE),
  ('Oddanchatram Vegetable Market', 'ஒட்டன்சத்திரம் காய்கறி சந்தை', 'Dindigul', 'Tamil Nadu', 10.4836, 77.7524, 'Regional Hub', TRUE)
ON CONFLICT (name, district, state) DO NOTHING;
