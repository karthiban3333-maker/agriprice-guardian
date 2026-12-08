-- ============================================================================
-- AgriPrice Guardian - Supabase PostgreSQL Schema with Row Level Security
-- ============================================================================
-- Run this script in the Supabase SQL Editor to initialize the database.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. PROFILES (Linked to Supabase auth.users or standalone UUID in demo mode)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    phone TEXT,
    role TEXT NOT NULL DEFAULT 'farmer' CHECK (role IN ('farmer', 'admin')),
    district TEXT DEFAULT 'Coimbatore',
    village TEXT,
    preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'ta')),
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_district ON public.profiles(district);

-- ----------------------------------------------------------------------------
-- 2. CROPS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crops (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    name_ta TEXT,
    variety TEXT NOT NULL DEFAULT 'Local',
    unit TEXT NOT NULL DEFAULT 'Quintal',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (name, variety)
);

CREATE INDEX IF NOT EXISTS idx_crops_name ON public.crops(name);

-- ----------------------------------------------------------------------------
-- 2B. CROP_SHELF_LIFE (Editable admin assumptions for Sell-or-Hold Advisor)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crop_shelf_life (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    crop_id UUID UNIQUE NOT NULL REFERENCES public.crops(id) ON DELETE CASCADE,
    shelf_life_days INTEGER NOT NULL DEFAULT 5 CHECK (shelf_life_days >= 1 AND shelf_life_days <= 30),
    spoilage_rate_per_day NUMERIC(6, 4) NOT NULL DEFAULT 0.02 CHECK (spoilage_rate_per_day >= 0 AND spoilage_rate_per_day <= 0.5),
    notes TEXT NOT NULL DEFAULT 'Assumption – editable by admin',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 3. MANDIS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.mandis (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    name_ta TEXT,
    district TEXT NOT NULL,
    state TEXT NOT NULL DEFAULT 'Tamil Nadu',
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    market_type TEXT NOT NULL DEFAULT 'Regulated Mandi',
    contact_phone TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (name, district, state)
);

CREATE INDEX IF NOT EXISTS idx_mandis_district ON public.mandis(district);
CREATE INDEX IF NOT EXISTS idx_mandis_active ON public.mandis(is_active);

-- ----------------------------------------------------------------------------
-- 4. MARKET_PRICES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.market_prices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    crop_id UUID NOT NULL REFERENCES public.crops(id) ON DELETE CASCADE,
    mandi_id UUID NOT NULL REFERENCES public.mandis(id) ON DELETE CASCADE,
    variety TEXT NOT NULL DEFAULT 'Local',
    min_price NUMERIC(10, 2) NOT NULL CHECK (min_price >= 0),
    max_price NUMERIC(10, 2) NOT NULL CHECK (max_price >= 0),
    modal_price NUMERIC(10, 2) NOT NULL CHECK (modal_price >= 0),
    arrival_quantity NUMERIC(12, 2) CHECK (arrival_quantity >= 0),
    price_date DATE NOT NULL,
    source TEXT NOT NULL DEFAULT 'Synthetic Demo Data',
    source_record_id TEXT,
    data_category TEXT NOT NULL DEFAULT 'demo' CHECK (data_category IN ('recent', 'historical', 'demo', 'official')),
    fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
    audit_note TEXT,
    CONSTRAINT uq_market_price_record UNIQUE (crop_id, mandi_id, variety, price_date, source)
);

CREATE INDEX IF NOT EXISTS idx_market_prices_crop_mandi_date ON public.market_prices(crop_id, mandi_id, price_date DESC);
CREATE INDEX IF NOT EXISTS idx_market_prices_date ON public.market_prices(price_date DESC);
CREATE INDEX IF NOT EXISTS idx_market_prices_verification ON public.market_prices(verification_status);

-- ----------------------------------------------------------------------------
-- 5. FARMER_CROPS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.farmer_crops (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    crop_id UUID NOT NULL REFERENCES public.crops(id) ON DELETE CASCADE,
    expected_quantity NUMERIC(10, 2) NOT NULL DEFAULT 10.0 CHECK (expected_quantity >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, crop_id)
);

CREATE INDEX IF NOT EXISTS idx_farmer_crops_user ON public.farmer_crops(user_id);

-- ----------------------------------------------------------------------------
-- 6. PRICE_ALERTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.price_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    crop_id UUID NOT NULL REFERENCES public.crops(id) ON DELETE CASCADE,
    mandi_id UUID REFERENCES public.mandis(id) ON DELETE CASCADE,
    target_price NUMERIC(10, 2) NOT NULL CHECK (target_price >= 0),
    condition TEXT NOT NULL CHECK (
        condition IN (
            'target_reached',
            'rises_above',
            'drops_below',
            'rises_by_percent',
            'better_net_return'
        )
    ),
    percentage_threshold NUMERIC(6, 2),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_price_alerts_user ON public.price_alerts(user_id);
CREATE INDEX IF NOT EXISTS idx_price_alerts_active ON public.price_alerts(is_active);

-- ----------------------------------------------------------------------------
-- 7. NOTIFICATIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    alert_id UUID REFERENCES public.price_alerts(id) ON DELETE SET NULL,
    market_price_id UUID REFERENCES public.market_prices(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    crop_name TEXT,
    mandi_name TEXT,
    triggered_price NUMERIC(10, 2),
    status TEXT NOT NULL DEFAULT 'unread' CHECK (status IN ('unread', 'read')),
    sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_notification_dedup UNIQUE (user_id, alert_id, market_price_id)
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_status ON public.notifications(user_id, status);

-- ----------------------------------------------------------------------------
-- 8. TRANSPORT_COSTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.transport_costs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    mandi_id UUID NOT NULL REFERENCES public.mandis(id) ON DELETE CASCADE,
    transport_cost_per_quintal NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (transport_cost_per_quintal >= 0),
    other_cost_per_quintal NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (other_cost_per_quintal >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, mandi_id)
);

-- ----------------------------------------------------------------------------
-- 9. PREDICTIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.predictions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    crop_id UUID NOT NULL REFERENCES public.crops(id) ON DELETE CASCADE,
    mandi_id UUID NOT NULL REFERENCES public.mandis(id) ON DELETE CASCADE,
    prediction_date DATE NOT NULL,
    target_date DATE NOT NULL,
    predicted_price NUMERIC(10, 2) NOT NULL,
    lower_price NUMERIC(10, 2),
    upper_price NUMERIC(10, 2),
    model_name TEXT NOT NULL,
    mae_score NUMERIC(10, 2),
    trend TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (crop_id, mandi_id, prediction_date, target_date, model_name)
);

CREATE INDEX IF NOT EXISTS idx_predictions_crop_mandi ON public.predictions(crop_id, mandi_id, target_date);

-- ----------------------------------------------------------------------------
-- 10. DATA_IMPORTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.data_imports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source TEXT NOT NULL,
    file_name TEXT NOT NULL,
    total_rows INTEGER NOT NULL DEFAULT 0,
    records_imported INTEGER NOT NULL DEFAULT 0,
    records_rejected INTEGER NOT NULL DEFAULT 0,
    duplicate_records INTEGER NOT NULL DEFAULT 0,
    verification_required INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'completed',
    imported_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 11. WEATHER_CACHE (Open-Meteo 3-hour cached daily weather per mandi)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.weather_cache (
    mandi_id UUID PRIMARY KEY REFERENCES public.mandis(id) ON DELETE CASCADE,
    payload_json TEXT NOT NULL,
    fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 12. REFERENCE_PRICES (Admin-managed reference / support prices with source)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reference_prices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    crop_id UUID NOT NULL REFERENCES public.crops(id) ON DELETE CASCADE,
    reference_type TEXT NOT NULL DEFAULT 'MSP / Reference',
    price_inr_per_quintal NUMERIC(10, 2) NOT NULL CHECK (price_inr_per_quintal > 0),
    source_name TEXT NOT NULL,
    source_url TEXT,
    effective_from DATE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.reference_prices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated read reference prices" ON public.reference_prices
    FOR SELECT USING (auth.role() = 'authenticated' OR TRUE);
CREATE POLICY "Admins manage reference prices" ON public.reference_prices
    FOR ALL USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- 13. SHARED_TRANSPORT_POOLS & PARTICIPANTS (Optional Group Sell)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.shared_transport_pools (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    creator_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    district TEXT NOT NULL,
    crop_id UUID NOT NULL REFERENCES public.crops(id) ON DELETE CASCADE,
    mandi_id UUID NOT NULL REFERENCES public.mandis(id) ON DELETE CASCADE,
    target_date DATE NOT NULL,
    estimated_total_truck_cost NUMERIC(10, 2) NOT NULL CHECK (estimated_total_truck_cost > 0),
    notes TEXT,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.shared_transport_participants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pool_id UUID NOT NULL REFERENCES public.shared_transport_pools(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    quantity_quintals NUMERIC(10, 2) NOT NULL CHECK (quantity_quintals > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (pool_id, user_id)
);

ALTER TABLE public.shared_transport_pools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_transport_participants ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated read shared transport pools" ON public.shared_transport_pools
    FOR SELECT USING (auth.role() = 'authenticated' OR public.is_admin());
CREATE POLICY "Farmers manage own shared transport pools" ON public.shared_transport_pools
    FOR ALL USING (auth.uid() = creator_user_id) WITH CHECK (auth.uid() = creator_user_id);

CREATE POLICY "Authenticated read pool participants" ON public.shared_transport_participants
    FOR SELECT USING (auth.role() = 'authenticated' OR public.is_admin());
CREATE POLICY "Farmers manage own pool participation" ON public.shared_transport_participants
    FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES FOR SUPABASE
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crop_shelf_life ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mandis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.market_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.farmer_crops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transport_costs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_imports ENABLE ROW LEVEL SECURITY;

-- Helper function to check admin role safely
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin' AND is_active = TRUE
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Profiles: users read/update own profile (excluding role elevation); admins read/manage all
CREATE POLICY "Users read own profile" ON public.profiles
    FOR SELECT USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "Users update own profile without role change" ON public.profiles
    FOR UPDATE USING (auth.uid() = id)
    WITH CHECK (
        auth.uid() = id
        AND role = (SELECT role FROM public.profiles WHERE id = auth.uid())
    );

CREATE POLICY "Admins manage all profiles" ON public.profiles
    FOR ALL USING (public.is_admin());

-- Public/Authenticated read-only catalogs
CREATE POLICY "Authenticated read crops" ON public.crops
    FOR SELECT USING (auth.role() = 'authenticated' OR is_active = TRUE);
CREATE POLICY "Admins manage crops" ON public.crops
    FOR ALL USING (public.is_admin());

CREATE POLICY "Authenticated read crop shelf life" ON public.crop_shelf_life
    FOR SELECT USING (auth.role() = 'authenticated' OR TRUE);
CREATE POLICY "Admins manage crop shelf life" ON public.crop_shelf_life
    FOR ALL USING (public.is_admin());

CREATE POLICY "Authenticated read mandis" ON public.mandis
    FOR SELECT USING (auth.role() = 'authenticated' OR is_active = TRUE);
CREATE POLICY "Admins manage mandis" ON public.mandis
    FOR ALL USING (public.is_admin());

CREATE POLICY "Read verified market prices" ON public.market_prices
    FOR SELECT USING (verification_status = 'verified' OR public.is_admin());
CREATE POLICY "Admins manage market prices" ON public.market_prices
    FOR ALL USING (public.is_admin());

CREATE POLICY "Read predictions" ON public.predictions
    FOR SELECT USING (auth.role() = 'authenticated' OR TRUE);
CREATE POLICY "Admins manage predictions" ON public.predictions
    FOR ALL USING (public.is_admin());

-- Farmer-owned tables
CREATE POLICY "Farmers manage own crops" ON public.farmer_crops
    FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Farmers manage own alerts" ON public.price_alerts
    FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Farmers read/update own notifications" ON public.notifications
    FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Farmers mark own notifications read" ON public.notifications
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Farmers manage own transport costs" ON public.transport_costs
    FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Admin-only tables
CREATE POLICY "Admins manage data imports" ON public.data_imports
    FOR ALL USING (public.is_admin());

-- ============================================================================
-- PHASE 1 & 2 ADDITIVE SCHEMA (GUEST FARMER, PHONE OTP/PIN & MANDI DEALER MARKETPLACE)
-- Non-destructive alterations & new tables
-- ============================================================================
ALTER TABLE public.profiles ALTER COLUMN email DROP NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_guest BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS pin_hash TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS pin_failed_attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS pin_locked_until TIMESTAMPTZ;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check CHECK (role IN ('farmer', 'dealer', 'admin'));
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_phone_unique ON public.profiles(phone) WHERE phone IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.otp_verifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phone TEXT NOT NULL,
    otp_hash TEXT NOT NULL,
    purpose TEXT NOT NULL DEFAULT 'login',
    attempts INTEGER NOT NULL DEFAULT 0,
    used BOOLEAN NOT NULL DEFAULT FALSE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_otp_phone ON public.otp_verifications(phone);

CREATE TABLE IF NOT EXISTS public.dealer_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
    mandi_id UUID NOT NULL REFERENCES public.mandis(id) ON DELETE RESTRICT,
    business_name TEXT NOT NULL,
    licence_no TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.buy_bids (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dealer_id UUID NOT NULL REFERENCES public.dealer_profiles(id) ON DELETE CASCADE,
    crop_id UUID NOT NULL REFERENCES public.crops(id) ON DELETE CASCADE,
    price_per_quintal NUMERIC(10, 2) NOT NULL CHECK (price_per_quintal > 0),
    price_a NUMERIC(10, 2),
    price_b NUMERIC(10, 2),
    price_c NUMERIC(10, 2),
    min_qty_kg NUMERIC(10, 2) NOT NULL DEFAULT 50 CHECK (min_qty_kg > 0),
    max_qty_kg NUMERIC(10, 2) NOT NULL DEFAULT 10000 CHECK (max_qty_kg >= min_qty_kg),
    valid_until TIMESTAMPTZ NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    is_flagged BOOLEAN NOT NULL DEFAULT FALSE,
    flag_reason TEXT,
    grade TEXT NOT NULL DEFAULT 'ANY' CHECK (grade IN ('A', 'B', 'C', 'ANY')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.buy_bids ADD COLUMN IF NOT EXISTS grade TEXT NOT NULL DEFAULT 'ANY';
ALTER TABLE public.buy_bids ADD COLUMN IF NOT EXISTS price_a NUMERIC(10, 2);
ALTER TABLE public.buy_bids ADD COLUMN IF NOT EXISTS price_b NUMERIC(10, 2);
ALTER TABLE public.buy_bids ADD COLUMN IF NOT EXISTS price_c NUMERIC(10, 2);
CREATE INDEX IF NOT EXISTS idx_buy_bids_crop_active ON public.buy_bids(crop_id, is_active, valid_until);

CREATE TABLE IF NOT EXISTS public.farmer_stocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    crop_id UUID NOT NULL REFERENCES public.crops(id) ON DELETE CASCADE,
    quantity_kg NUMERIC(10, 2) NOT NULL CHECK (quantity_kg > 0),
    grade TEXT NOT NULL DEFAULT 'B' CHECK (grade IN ('A', 'B', 'C')),
    photo_path TEXT,
    photo_required BOOLEAN NOT NULL DEFAULT FALSE,
    expected_price_per_quintal NUMERIC(10, 2),
    ready_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'matched', 'sold', 'withdrawn')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.farmer_stocks ADD COLUMN IF NOT EXISTS grade TEXT NOT NULL DEFAULT 'B';
ALTER TABLE public.farmer_stocks ADD COLUMN IF NOT EXISTS photo_path TEXT;
ALTER TABLE public.farmer_stocks ADD COLUMN IF NOT EXISTS photo_required BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS idx_farmer_stocks_user ON public.farmer_stocks(user_id, status);

CREATE TABLE IF NOT EXISTS public.interests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farmer_stock_id UUID NOT NULL REFERENCES public.farmer_stocks(id) ON DELETE CASCADE,
    bid_id UUID REFERENCES public.buy_bids(id) ON DELETE SET NULL,
    dealer_id UUID REFERENCES public.dealer_profiles(id) ON DELETE CASCADE,
    initiator TEXT NOT NULL CHECK (initiator IN ('farmer', 'dealer')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'expired')),
    quality_status TEXT NOT NULL DEFAULT 'pending' CHECK (quality_status IN ('pending', 'confirmed', 'downgraded', 'farmer_accepted', 'farmer_rejected')),
    final_grade TEXT,
    final_price NUMERIC(10, 2),
    downgrade_reason TEXT,
    token_no INTEGER,
    slot_date DATE,
    slot_label TEXT,
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.interests ADD COLUMN IF NOT EXISTS token_no INTEGER;
ALTER TABLE public.interests ADD COLUMN IF NOT EXISTS slot_date DATE;
ALTER TABLE public.interests ADD COLUMN IF NOT EXISTS slot_label TEXT;
ALTER TABLE public.interests ADD COLUMN IF NOT EXISTS quality_status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE public.interests ADD COLUMN IF NOT EXISTS final_grade TEXT;
ALTER TABLE public.interests ADD COLUMN IF NOT EXISTS final_price NUMERIC(10, 2);
ALTER TABLE public.interests ADD COLUMN IF NOT EXISTS downgrade_reason TEXT;
CREATE INDEX IF NOT EXISTS idx_interests_stock_dealer ON public.interests(farmer_stock_id, dealer_id, status);

ALTER TABLE public.otp_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dealer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buy_bids ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.farmer_stocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Dealers manage own profile" ON public.dealer_profiles
    FOR ALL USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Dealers manage own bids" ON public.buy_bids
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.dealer_profiles dp WHERE dp.id = dealer_id AND dp.user_id = auth.uid())
        OR public.is_admin()
    );
CREATE POLICY "Authenticated read active approved bids" ON public.buy_bids
    FOR SELECT USING (is_active = TRUE AND is_flagged = FALSE);

CREATE POLICY "Farmers manage own stocks" ON public.farmer_stocks
    FOR ALL USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Approved dealers view available farmer stocks" ON public.farmer_stocks
    FOR SELECT USING (
        status = 'available' AND EXISTS (
            SELECT 1 FROM public.dealer_profiles dp WHERE dp.user_id = auth.uid() AND dp.status = 'approved'
        )
    );

CREATE POLICY "Participants read own interests" ON public.interests
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.farmer_stocks fs WHERE fs.id = farmer_stock_id AND fs.user_id = auth.uid())
        OR EXISTS (SELECT 1 FROM public.dealer_profiles dp WHERE dp.id = dealer_id AND dp.user_id = auth.uid())
        OR public.is_admin()
    );
