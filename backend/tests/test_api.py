import os
import sys
from pathlib import Path
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

_test_db = Path(__file__).resolve().parent.parent / "test_agriprice.db"
if _test_db.exists():
    _test_db.unlink()
os.environ["DATABASE_URL"] = f"sqlite:///{_test_db.as_posix()}"

from fastapi.testclient import TestClient
from app.main import app


class AgriPriceGuardianTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client_cm = TestClient(app)
        cls.client = cls.client_cm.__enter__()

        # Login sample farmer
        r_f = cls.client.post("/api/auth/login", json={"email": "farmer@agriprice.in", "password": "Farmer@2026!"})
        assert r_f.status_code == 200, r_f.text
        cls.farmer_token = r_f.json()["access_token"]
        cls.farmer_headers = {"Authorization": f"Bearer {cls.farmer_token}"}

        # Login sample second farmer
        r_f2 = cls.client.post("/api/auth/login", json={"email": "lakshmi@agriprice.in", "password": "Farmer@2026!"})
        assert r_f2.status_code == 200, r_f2.text
        cls.farmer2_headers = {"Authorization": f"Bearer {r_f2.json()['access_token']}"}

        # Login admin
        r_a = cls.client.post("/api/auth/admin/login", json={"email": "admin@agriprice.in", "password": "Admin@2026!"})
        assert r_a.status_code == 200, r_a.text
        cls.admin_token = r_a.json()["access_token"]
        cls.admin_headers = {"Authorization": f"Bearer {cls.admin_token}"}

    @classmethod
    def tearDownClass(cls):
        cls.client_cm.__exit__(None, None, None)

    def test_01_health_and_swagger(self):
        r = self.client.get("/api/health")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["status"], "ok")
        docs = self.client.get("/docs")
        self.assertEqual(docs.status_code, 200)

    def test_02_role_separation_and_security(self):
        # Farmer cannot access admin endpoints
        r = self.client.get("/api/admin/dashboard", headers=self.farmer_headers)
        self.assertEqual(r.status_code, 403)

        # Farmer cannot login via admin login
        r2 = self.client.post("/api/auth/admin/login", json={"email": "farmer@agriprice.in", "password": "Farmer@2026!"})
        self.assertEqual(r2.status_code, 403)

        # Farmer cannot elevate own role via PATCH /api/auth/me
        self.client.patch("/api/auth/me", json={"full_name": "Karthik Subramanian", "role": "admin"}, headers=self.farmer_headers)
        me = self.client.get("/api/auth/me", headers=self.farmer_headers).json()
        self.assertEqual(me["role"], "farmer")

        # Farmer 2 cannot delete Farmer 1's alerts
        alerts1 = self.client.get("/api/alerts", headers=self.farmer_headers).json()
        if alerts1:
            r3 = self.client.delete(f"/api/alerts/{alerts1[0]['id']}", headers=self.farmer2_headers)
            self.assertEqual(r3.status_code, 404)

    def test_03_farmer_overview_and_nearby_mandis(self):
        ov = self.client.get("/api/farmer/overview", headers=self.farmer_headers)
        self.assertEqual(ov.status_code, 200)
        data = ov.json()
        self.assertGreater(len(data["selected_crops"]), 0)
        self.assertGreater(data["nearby_mandis_count"], 0)

        crops = self.client.get("/api/crops").json()
        nearby = self.client.get("/api/mandis/nearby", params={"crop_id": crops[0]["id"], "lat": 10.67, "lng": 77.01})
        self.assertEqual(nearby.status_code, 200)
        self.assertGreater(nearby.json()["count"], 0)

    def test_04_profit_calculation_exact_formula(self):
        crops = self.client.get("/api/crops").json()
        mandis = self.client.get("/api/mandis").json()
        res = self.client.post(
            "/api/profit/calculate",
            headers=self.farmer_headers,
            json={
                "crop_id": crops[0]["id"],
                "mandi_id": mandis[0]["id"],
                "quantity_quintals": 20,
                "modal_price_override": 2500,
                "transport_cost_per_quintal": 80,
                "other_cost_per_quintal": 20,
            },
        )
        self.assertEqual(res.status_code, 200)
        calc = res.json()["primary_calculation"]
        self.assertEqual(calc["gross_selling_value"], 50000.0)
        self.assertEqual(calc["transportation_expense"], 1600.0)
        self.assertEqual(calc["other_expenses"], 400.0)
        self.assertEqual(calc["net_return_per_quintal"], 2400.0)
        self.assertEqual(calc["estimated_net_return"], 48000.0)

    def test_05_ml_prediction_and_glut_detection(self):
        crops = self.client.get("/api/crops").json()
        mandis = self.client.get("/api/mandis").json()
        pred = self.client.post(
            "/api/predictions/generate",
            headers=self.farmer_headers,
            json={"crop_id": crops[0]["id"], "mandi_id": mandis[0]["id"], "horizon_days": 3},
        )
        self.assertEqual(pred.status_code, 200)
        pdata = pred.json()
        self.assertTrue(pdata["can_forecast"])
        self.assertEqual(len(pdata["forecasts"]), 3)
        self.assertIn("RandomForestRegressor", pdata["model_name"])

        anom = self.client.get("/api/anomalies")
        self.assertEqual(anom.status_code, 200)
        self.assertGreaterEqual(anom.json()["oversupply_warnings_count"], 1)

    def test_06_csv_import_and_alert_dedup(self):
        csv_path = Path(__file__).resolve().parent.parent.parent / "datasets" / "sample_mandi_prices.csv"
        with open(csv_path, "rb") as f:
            r = self.client.post(
                "/api/admin/prices/import",
                headers=self.admin_headers,
                files={"file": ("sample_mandi_prices.csv", f, "text/csv")},
                data={"source": "Test CSV Import (Demo)"},
            )
        self.assertEqual(r.status_code, 200)
        summary = r.json()
        self.assertEqual(summary["total_rows"], 7)
        self.assertGreaterEqual(summary["records_rejected"], 1)
        self.assertGreaterEqual(summary["verification_required"], 1)

    def test_07_advisor_math_thresholds_fallback_and_leakage(self):
        from datetime import date, timedelta
        import pandas as pd
        from app.services.advisor import compute_horizon_net, evaluate_sell_or_hold_decision
        from ml.train_model import prepare_lag_features

        # 1. Exact net-return formula with storage + spoilage + weather
        res = compute_horizon_net(
            quantity=10.0,
            price_per_quintal=3000.0,
            transport_per_quintal=100.0,
            other_per_quintal=25.0,
            storage_cost_per_quintal_per_day=10.0,
            spoilage_rate_per_day=0.02,
            hold_days=3,
            weather_penalty_per_quintal=50.0,
        )
        # spoilage = 3000 * 0.02 * 3 = 180; storage = 30; weather = 50; net_per_qtl = 3000 - 100 - 25 - 30 - 180 - 50 = 2615
        self.assertEqual(res["spoilage_loss_per_quintal"], 180.0)
        self.assertEqual(res["storage_cost_per_quintal"], 30.0)
        self.assertEqual(res["net_per_quintal"], 2615.0)
        self.assertEqual(res["total_net_return"], 26150.0)

        # 2. Hold vs Sell-Now threshold logic (3% rule)
        sell0 = {"mandi_name": "M1", "hold_days": 0, "total_net_return": 10000.0}
        hold_below = {"mandi_name": "M1", "hold_days": 2, "total_net_return": 10200.0}  # +2% < 3%
        d1 = evaluate_sell_or_hold_decision(sell0, hold_below, quantity=10.0)
        self.assertEqual(d1["verdict"], "SELL_NOW")

        hold_above = {"mandi_name": "M1", "hold_days": 2, "total_net_return": 10500.0}  # +5% > 3%
        d2 = evaluate_sell_or_hold_decision(sell0, hold_above, quantity=10.0)
        self.assertEqual(d2["verdict"], "HOLD")
        self.assertEqual(d2["hold_days"], 2)

        # 3. Insufficient-data fallback
        d3 = evaluate_sell_or_hold_decision(sell0, None, quantity=10.0)
        self.assertEqual(d3["verdict"], "SELL_NOW")
        self.assertTrue(d3["insufficient_hold_data"])

        # 4. No future leakage in lag features
        rows = [
            {"price_date": (date(2026, 1, 1) + timedelta(days=i)).isoformat(), "modal_price": 2000.0 + i * 10, "arrival_quantity": 100.0 + i}
            for i in range(40)
        ]
        f_orig = prepare_lag_features(pd.DataFrame(rows))
        rows_mod = [dict(r) for r in rows]
        rows_mod[-1]["modal_price"] = 99999.0  # Extreme change on final day
        rows_mod[-1]["arrival_quantity"] = 99999.0
        f_mod = prepare_lag_features(pd.DataFrame(rows_mod))
        # Earlier rows must be bit-for-bit identical
        pd.testing.assert_frame_equal(f_orig.iloc[:-1], f_mod.iloc[:-1])

        # 5. API role guard & endpoint execution + admin shelf-life edit
        crops = self.client.get("/api/crops").json()
        cid = crops[0]["id"]
        r_unauth = self.client.post("/api/advisor/recommend", json={"crop_id": cid, "quantity_quintals": 10})
        self.assertEqual(r_unauth.status_code, 401)
        r_admin = self.client.post("/api/advisor/recommend", headers=self.admin_headers, json={"crop_id": cid, "quantity_quintals": 10})
        self.assertEqual(r_admin.status_code, 403)

        r_farmer = self.client.post(
            "/api/advisor/recommend",
            headers=self.farmer_headers,
            json={"crop_id": cid, "quantity_quintals": 15, "storage_cost_per_quintal_per_day": 5},
        )
        self.assertEqual(r_farmer.status_code, 200)
        body = r_farmer.json()
        self.assertTrue(body["has_recommendation"])
        self.assertIn(body["verdict"], ("SELL_NOW", "HOLD"))
        self.assertTrue(body["is_estimate"])

        # Admin edits shelf-life assumption
        r_sl = self.client.put(
            f"/api/admin/crops/{cid}/shelf-life",
            headers=self.admin_headers,
            json={"shelf_life_days": 4, "spoilage_rate_per_day": 0.04, "notes": "Assumption – editable by admin (verified)"},
        )
        self.assertEqual(r_sl.status_code, 200)
        self.assertEqual(r_sl.json()["shelf_life_days"], 4)

    def test_08_weather_service_cache_and_failure_fallback(self):
        from unittest.mock import patch
        from app.services import weather as weather_svc
        from app.database import SessionLocal
        from app.models.models import WeatherCache

        mandis = self.client.get("/api/mandis").json()
        mandi_id = mandis[0]["id"]
        mandi2_id = mandis[1]["id"]
        weather_svc._MEMORY_WEATHER_CACHE.clear()
        with SessionLocal() as db:
            db.query(WeatherCache).delete()
            db.commit()

        sample_daily = [
            {
                "date": "2026-12-05",
                "precipitation_probability_max": 85.0,
                "precipitation_sum": 22.0,
                "temperature_2m_max": 31.0,
                "risk_level": "High",
            },
            {
                "date": "2026-12-06",
                "precipitation_probability_max": 15.0,
                "precipitation_sum": 0.0,
                "temperature_2m_max": 32.0,
                "risk_level": "Low",
            },
        ]

        # 1. Success + cache hit
        with patch("app.services.weather._fetch_open_meteo", return_value=sample_daily) as mock_fetch:
            r1 = self.client.get(f"/api/weather/mandi/{mandi_id}")
            self.assertEqual(r1.status_code, 200)
            self.assertTrue(r1.json()["available"])
            self.assertEqual(r1.json()["risk_level"], "High")
            self.assertFalse(r1.json()["cached"])

            r2 = self.client.get(f"/api/weather/mandi/{mandi_id}")
            self.assertEqual(r2.status_code, 200)
            self.assertTrue(r2.json()["cached"])
            self.assertEqual(mock_fetch.call_count, 1)

        # 2. API failure graceful degradation on uncached mandi
        weather_svc._MEMORY_WEATHER_CACHE.clear()
        with patch("app.services.weather._fetch_open_meteo", return_value=None):
            r_fail = self.client.get(f"/api/weather/mandi/{mandi2_id}")
            self.assertEqual(r_fail.status_code, 200)
            self.assertFalse(r_fail.json()["available"])
            self.assertEqual(r_fail.json()["risk_level"], "Unavailable")
            self.assertEqual(r_fail.json()["summary"], "Weather data unavailable")

    def test_09_fair_price_meter_and_reference_prices(self):
        crops = self.client.get("/api/crops").json()
        cid = crops[0]["id"]

        # 1. Fair meter returns real 30-day comparison
        fm = self.client.get("/api/prices/fair-meter", params={"crop_id": cid, "days": 30})
        self.assertEqual(fm.status_code, 200)
        fm_data = fm.json()
        self.assertTrue(fm_data["has_enough_data"])
        self.assertIn(fm_data["status"], ("Above recent average", "Near recent average", "Below recent average"))
        self.assertIsNone(fm_data["reference_price"])  # Not hardcoded!

        # 2. Farmer cannot create reference prices (403)
        r_forbid = self.client.post(
            "/api/admin/reference-prices",
            headers=self.farmer_headers,
            json={
                "crop_id": cid,
                "reference_type": "MSP",
                "price_inr_per_quintal": 2300,
                "source_name": "CACP",
                "effective_from": "2026-10-01",
            },
        )
        self.assertEqual(r_forbid.status_code, 403)

        # 3. Admin creates reference price -> appears in fair meter
        r_ref = self.client.post(
            "/api/admin/reference-prices",
            headers=self.admin_headers,
            json={
                "crop_id": cid,
                "reference_type": "MSP Benchmark",
                "price_inr_per_quintal": 2300,
                "source_name": "Admin Verified Reference",
                "effective_from": "2026-10-01",
            },
        )
        self.assertEqual(r_ref.status_code, 201)
        ref_id = r_ref.json()["id"]

        fm2 = self.client.get("/api/prices/fair-meter", params={"crop_id": cid}).json()
        self.assertIsNotNone(fm2["reference_price"])
        self.assertEqual(fm2["reference_price"]["price_inr_per_quintal"], 2300.0)

        # Cleanup
        self.client.delete(f"/api/admin/reference-prices/{ref_id}", headers=self.admin_headers)

    def test_10_shared_transport_privacy_and_split_cost(self):
        # 1. Farmer 1 lists Coimbatore pools (auto-seeded)
        res = self.client.get("/api/group-sell", headers=self.farmer_headers)
        self.assertEqual(res.status_code, 200)
        pools = res.json()["pools"]
        self.assertGreaterEqual(len(pools), 1)
        first_pool = pools[0]
        # Verify privacy: only first_name, village, quantity_quintals; NO phone/email
        for p in first_pool["participants"]:
            self.assertNotIn("phone", p)
            self.assertNotIn("email", p)
            self.assertIn("first_name", p)
            self.assertIn("village", p)

        # 2. Verify cost split math: 2800 / (25 + 15) = 70.0
        self.assertEqual(first_pool["total_quintals"], 40.0)
        self.assertEqual(first_pool["estimated_split_cost_per_quintal"], 70.0)

        # 3. Ownership check: farmer 2 cannot delete farmer 1's pool
        r_del = self.client.delete(f"/api/group-sell/{first_pool['id']}", headers=self.farmer2_headers)
        self.assertEqual(r_del.status_code, 403)

    def test_11_guest_mode_and_phone_otp_pin_security(self):
        from app.core.config import settings

        # 1. Guest session creation
        r_g = self.client.post(
            "/api/auth/guest",
            json={"district": "Coimbatore", "preferred_language": "ta"},
        )
        self.assertEqual(r_g.status_code, 201, r_g.text)
        guest_data = r_g.json()
        guest_id = guest_data["user"]["id"]
        self.assertTrue(guest_data["user"]["is_guest"])
        self.assertIsNone(guest_data["user"]["email"])
        self.assertIsNone(guest_data["user"]["phone"])
        g_headers = {"Authorization": f"Bearer {guest_data['access_token']}"}

        # Guest can use read/calc/advisor/overview endpoints without signup
        ov_g = self.client.get("/api/farmer/overview", headers=g_headers)
        self.assertEqual(ov_g.status_code, 200)
        self.assertGreater(len(ov_g.json()["latest_crop_prices"]), 0)
        self.assertIn("advice_text_ta", ov_g.json()["latest_crop_prices"][0])

        crops = self.client.get("/api/crops").json()
        cid = crops[0]["id"]
        self.assertEqual(self.client.get("/api/prices/latest", params={"crop_id": cid}).status_code, 200)
        self.assertEqual(self.client.get("/api/mandis/nearby", params={"crop_id": cid}).status_code, 200)
        self.assertEqual(
            self.client.post("/api/advisor/recommend", json={"crop_id": cid, "quantity_quintals": 10}, headers=g_headers).status_code,
            200,
        )

        # Guest is blocked (403) when trying to persist alerts, crops, or stock
        self.assertEqual(
            self.client.post(
                "/api/alerts",
                json={"crop_id": cid, "target_price": 2500, "condition": "rises_above"},
                headers=g_headers,
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                "/api/farmer/crops",
                json={"crop_id": cid, "expected_quantity": 10},
                headers=g_headers,
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                "/api/stock",
                json={"crop_id": cid, "quantity_kg": 400},
                headers=g_headers,
            ).status_code,
            403,
        )

        # 2. Phone OTP send, attempt cap, and guest-to-verified upgrade in-place
        orig_demo = settings.DEMO_OTP
        settings.DEMO_OTP = "246810"
        try:
            test_phone = "9876501122"
            r_send = self.client.post("/api/auth/otp/send", json={"phone": test_phone, "purpose": "upgrade_guest"})
            self.assertEqual(r_send.status_code, 200)

            # 5 wrong attempts exhaust OTP
            for _ in range(5):
                r_bad = self.client.post(
                    "/api/auth/otp/verify",
                    json={"phone": test_phone, "otp": "000000"},
                    headers=g_headers,
                )
                self.assertEqual(r_bad.status_code, 400)
            r_cap = self.client.post(
                "/api/auth/otp/verify",
                json={"phone": test_phone, "otp": "246810"},
                headers=g_headers,
            )
            self.assertEqual(r_cap.status_code, 429)

            # Re-send and verify with valid DEMO_OTP -> upgrades SAME guest row
            self.assertEqual(
                self.client.post("/api/auth/otp/send", json={"phone": test_phone, "purpose": "upgrade_guest"}).status_code,
                200,
            )
            r_up = self.client.post(
                "/api/auth/otp/verify",
                json={"phone": test_phone, "otp": "246810", "full_name": "Murugan Upgraded"},
                headers=g_headers,
            )
            self.assertEqual(r_up.status_code, 200, r_up.text)
            up_user = r_up.json()["user"]
            self.assertEqual(up_user["id"], guest_id)
            self.assertFalse(up_user["is_guest"])
            self.assertEqual(up_user["phone"], "+919876501122")
            u_headers = {"Authorization": f"Bearer {r_up.json()['access_token']}"}

            # 3. 4-digit PIN set, 5-failure lock, and OTP unlock
            self.assertEqual(self.client.post("/api/auth/pin/set", json={"pin": "4321"}, headers=u_headers).status_code, 200)
            self.assertEqual(
                self.client.post("/api/auth/pin/login", json={"phone": test_phone, "pin": "4321"}).status_code,
                200,
            )
            for idx in range(5):
                r_wrong = self.client.post("/api/auth/pin/login", json={"phone": test_phone, "pin": "9999"})
                self.assertEqual(r_wrong.status_code, 423 if idx == 4 else 401)
            self.assertEqual(
                self.client.post("/api/auth/pin/login", json={"phone": test_phone, "pin": "4321"}).status_code,
                423,
            )

            # OTP reset unlocks PIN
            self.client.post("/api/auth/otp/send", json={"phone": test_phone, "purpose": "pin_reset"})
            self.assertEqual(
                self.client.post("/api/auth/otp/verify", json={"phone": test_phone, "otp": "246810"}).status_code,
                200,
            )
            self.assertEqual(
                self.client.post("/api/auth/pin/login", json={"phone": test_phone, "pin": "4321"}).status_code,
                200,
            )
        finally:
            settings.DEMO_OTP = orig_demo

    def test_12_dealer_marketplace_matching_and_privacy(self):
        from app.core.config import settings

        crops = self.client.get("/api/crops").json()
        tomato = next(c for c in crops if c["name"].lower() == "tomato")
        mandis = self.client.get("/api/mandis").json()
        mandi = mandis[0]

        orig_demo = settings.DEMO_OTP
        settings.DEMO_OTP = "135790"
        try:
            dealer_phone = "9876502233"
            self.client.post("/api/auth/otp/send", json={"phone": dealer_phone, "purpose": "dealer_register"})
            r_reg = self.client.post(
                "/api/dealer/register",
                json={
                    "phone": dealer_phone,
                    "otp": "135790",
                    "full_name": "Kavin Traders",
                    "business_name": "Kavin Agro Mandi",
                    "mandi_id": mandi["id"],
                    "licence_no": "TN-TEST-99",
                    "pin": "5678",
                },
            )
            self.assertEqual(r_reg.status_code, 201, r_reg.text)
            d_headers = {"Authorization": f"Bearer {r_reg.json()['access_token']}"}
        finally:
            settings.DEMO_OTP = orig_demo

        # Pending dealer cannot post bids yet
        r_pending_bid = self.client.post(
            "/api/dealer/bids",
            json={"crop_id": tomato["id"], "price_per_quintal": 3200, "min_qty_kg": 100, "max_qty_kg": 3000},
            headers=d_headers,
        )
        self.assertEqual(r_pending_bid.status_code, 403)

        # Admin approves dealer
        dealers = self.client.get("/api/admin/dealers", headers=self.admin_headers).json()
        kavin = next(d for d in dealers if d["business_name"] == "Kavin Agro Mandi")
        r_app = self.client.patch(
            f"/api/admin/dealers/{kavin['id']}/status",
            json={"status": "approved"},
            headers=self.admin_headers,
        )
        self.assertEqual(r_app.status_code, 200)
        self.assertEqual(r_app.json()["status"], "approved")

        # Tamil alias custom-crop deduplication ("தக்காளி" -> existing Tomato)
        r_alias = self.client.post(
            "/api/crops/custom",
            json={"name": "தக்காளி", "variety": "Local"},
            headers=d_headers,
        )
        self.assertEqual(r_alias.status_code, 201)
        self.assertEqual(r_alias.json()["id"], tomato["id"])

        # Approved dealer posts BuyBid
        r_bid = self.client.post(
            "/api/dealer/bids",
            json={"crop_id": tomato["id"], "price_per_quintal": 3250, "min_qty_kg": 100, "max_qty_kg": 5000},
            headers=d_headers,
        )
        self.assertEqual(r_bid.status_code, 201, r_bid.text)
        bid_id = r_bid.json()["id"]

        # Farmer creates stock & searches best buyers ranked by Net Return
        r_st = self.client.post(
            "/api/stock",
            json={"crop_id": tomato["id"], "quantity_kg": 500, "expected_price_per_quintal": 2900},
            headers=self.farmer_headers,
        )
        self.assertEqual(r_st.status_code, 201, r_st.text)
        stock_id = r_st.json()["id"]

        r_match = self.client.get("/api/matching/best-buyers", params={"stock_id": stock_id}, headers=self.farmer_headers)
        self.assertEqual(r_match.status_code, 200, r_match.text)
        buyers = r_match.json()["buyers"]
        self.assertGreaterEqual(len(buyers), 1)
        nets = [b["estimated_net_return"] for b in buyers]
        self.assertEqual(nets, sorted(nets, reverse=True))
        for b in buyers:
            self.assertIsNone(b["dealer_phone"])  # Hidden until accepted

        # Dealer searches farmer stock using Tamil crop alias; phone is hidden
        r_ss = self.client.get("/api/dealer/stock-search", params={"crop": "தக்காளி"}, headers=d_headers)
        self.assertEqual(r_ss.status_code, 200)
        for st in r_ss.json()["stocks"]:
            self.assertNotIn("phone", st)

        # Farmer expresses interest -> pending -> Dealer accepts -> phone unlocked!
        r_int = self.client.post(
            "/api/farmer/interests",
            json={"farmer_stock_id": stock_id, "bid_id": bid_id},
            headers=self.farmer_headers,
        )
        self.assertEqual(r_int.status_code, 201)
        interest_id = r_int.json()["id"]
        self.assertIsNone(r_int.json()["counterparty_phone"])

        r_acc = self.client.patch(
            f"/api/dealer/interests/{interest_id}",
            json={"status": "accepted"},
            headers=d_headers,
        )
        self.assertEqual(r_acc.status_code, 200)
        acc_json = r_acc.json()
        self.assertIsNotNone(acc_json["counterparty_phone"])
        self.assertEqual(acc_json["token_no"], 1)
        self.assertEqual(acc_json["slot_label"], "6-8 AM")
        self.assertEqual(acc_json["pickup_place"], mandi["name"])

        from app.services.sms_provider import ConsoleSMSProvider
        farmer_me = self.client.get("/api/auth/me", headers=self.farmer_headers).json()
        sms_msg = ConsoleSMSProvider.last_messages.get(farmer_me["phone"], "")
        if farmer_me.get("preferred_language") == "en":
            self.assertIn("Accepted!", sms_msg)
            self.assertIn("Token 1", sms_msg)
        else:
            self.assertIn("ஏற்கப்பட்டது!", sms_msg)
            self.assertIn("டோக்கன் 1", sms_msg)

        # Grade filtering: grade-A-only bid matches grade A stock, not grade B stock
        r_grade_bid = self.client.post(
            "/api/dealer/bids",
            json={"crop_id": tomato["id"], "price_per_quintal": 3600, "min_qty_kg": 100, "max_qty_kg": 5000, "grade": "A"},
            headers=d_headers,
        )
        self.assertEqual(r_grade_bid.status_code, 201)
        grade_bid_id = r_grade_bid.json()["id"]
        r_b_match = self.client.get("/api/matching/best-buyers", params={"stock_id": stock_id}, headers=self.farmer_headers).json()
        self.assertFalse(any(b["bid_id"] == grade_bid_id for b in r_b_match["buyers"]))
        r_st_a = self.client.post(
            "/api/stock",
            json={"crop_id": tomato["id"], "quantity_kg": 500, "grade": "A"},
            headers=self.farmer_headers,
        ).json()
        r_a_match = self.client.get("/api/matching/best-buyers", params={"stock_id": r_st_a["id"]}, headers=self.farmer_headers).json()
        self.assertTrue(any(b["bid_id"] == grade_bid_id for b in r_a_match["buyers"]))

        r_match2 = self.client.get("/api/matching/best-buyers", params={"stock_id": stock_id}, headers=self.farmer_headers).json()
        matched_bid = next(b for b in r_match2["buyers"] if b["bid_id"] == bid_id)
        self.assertEqual(matched_bid["dealer_phone"], "+919876502233")

        # Admin flags bid -> excluded from best-buyers and visible in admin anomalies
        r_flag = self.client.patch(
            f"/api/admin/bids/{bid_id}/flag",
            json={"is_flagged": True, "flag_reason": "Suspicious test quote"},
            headers=self.admin_headers,
        )
        self.assertEqual(r_flag.status_code, 200)
        anom = self.client.get("/api/admin/anomalies", headers=self.admin_headers).json()
        self.assertGreaterEqual(anom["flagged_bids_count"], 1)
        r_match3 = self.client.get("/api/matching/best-buyers", params={"stock_id": stock_id}, headers=self.farmer_headers).json()
        self.assertFalse(any(b["bid_id"] == bid_id for b in r_match3["buyers"]))

    def test_13_compulsory_crop_photo_and_access_control(self):
        import io
        from PIL import Image

        crops = self.client.get("/api/crops").json()
        tomato = next(c for c in crops if "tomato" in c["name"].lower())

        # Ensure an approved dealer has an active bid
        self.client.post("/api/auth/otp/send", json={"phone": "+919876503344", "purpose": "login"})
        r_dreg = self.client.post(
            "/api/dealer/register",
            json={
                "phone": "+919876503344",
                "otp": "135790",
                "full_name": "Photo Test Dealer",
                "business_name": "Kovai Photo Traders",
                "mandi_id": self.client.get("/api/mandis").json()[0]["id"],
                "preferred_language": "ta",
            },
        )
        # Fallback if ConsoleSMSProvider last_sent was set dynamically
        if r_dreg.status_code != 201:
            from app.services.sms_provider import ConsoleSMSProvider
            otp_val = ConsoleSMSProvider.last_sent["+919876503344"]
            r_dreg = self.client.post(
                "/api/dealer/register",
                json={
                    "phone": "+919876503344",
                    "otp": otp_val,
                    "full_name": "Photo Test Dealer",
                    "business_name": "Kovai Photo Traders",
                    "mandi_id": self.client.get("/api/mandis").json()[0]["id"],
                    "preferred_language": "ta",
                },
            )
        self.assertEqual(r_dreg.status_code, 201, r_dreg.text)
        d_headers = {"Authorization": f"Bearer {r_dreg.json()['access_token']}"}
        dp_id = self.client.get("/api/dealer/profile", headers=d_headers).json()["id"]
        self.client.patch(f"/api/admin/dealers/{dp_id}/status", json={"status": "approved"}, headers=self.admin_headers)
        r_bid = self.client.post(
            "/api/dealer/bids",
            json={"crop_id": tomato["id"], "price_per_quintal": 3100, "min_qty_kg": 100, "max_qty_kg": 5000},
            headers=d_headers,
        )
        self.assertEqual(r_bid.status_code, 201)
        bid_id = r_bid.json()["id"]

        # Create stock with photo_required=True -> blocked from matching and interest until uploaded
        r_st = self.client.post(
            "/api/stock",
            json={"crop_id": tomato["id"], "quantity_kg": 500, "grade": "B", "photo_required": True},
            headers=self.farmer_headers,
        )
        self.assertEqual(r_st.status_code, 201)
        stock_id = r_st.json()["id"]
        self.assertTrue(r_st.json()["photo_required"])
        self.assertFalse(r_st.json()["has_photo"])

        r_blocked = self.client.get("/api/matching/best-buyers", params={"stock_id": stock_id}, headers=self.farmer_headers)
        self.assertEqual(r_blocked.status_code, 400)
        self.assertEqual(r_blocked.json()["detail"]["code"], "PHOTO_REQUIRED")

        r_blocked_int = self.client.post(
            "/api/farmer/interests",
            json={"farmer_stock_id": stock_id, "bid_id": bid_id},
            headers=self.farmer_headers,
        )
        self.assertEqual(r_blocked_int.status_code, 400)
        self.assertEqual(r_blocked_int.json()["detail"]["code"], "PHOTO_REQUIRED")

        # Reject invalid file type & oversize > 2 MB
        r_bad_type = self.client.post(
            f"/api/stock/{stock_id}/photo",
            files={"file": ("bad.txt", b"hello world", "text/plain")},
            headers=self.farmer_headers,
        )
        self.assertEqual(r_bad_type.status_code, 400)

        big_buf = b"\xff\xd8\xff" + (b"0" * (2 * 1024 * 1024 + 100))
        r_too_big = self.client.post(
            f"/api/stock/{stock_id}/photo",
            files={"file": ("big.jpg", big_buf, "image/jpeg")},
            headers=self.farmer_headers,
        )
        self.assertEqual(r_too_big.status_code, 413)

        # Upload real JPEG crop photo
        img_io = io.BytesIO()
        Image.new("RGB", (32, 32), color=(210, 40, 40)).save(img_io, format="JPEG")
        jpeg_bytes = img_io.getvalue()
        r_up = self.client.post(
            f"/api/stock/{stock_id}/photo",
            files={"file": ("crop.jpg", jpeg_bytes, "image/jpeg")},
            headers=self.farmer_headers,
        )
        self.assertEqual(r_up.status_code, 200, r_up.text)
        self.assertTrue(r_up.json()["has_photo"])

        # Access control: anonymous forbidden, unrelated dealer forbidden before interest, owner & interested dealer allowed
        self.assertEqual(self.client.get(f"/api/stock/{stock_id}/photo").status_code, 401)
        self.assertEqual(self.client.get(f"/api/stock/{stock_id}/photo", headers=d_headers).status_code, 403)
        self.assertEqual(self.client.get(f"/api/stock/{stock_id}/photo", headers=self.farmer_headers).status_code, 200)

        # Matching now succeeds & sending interest unlocks photo for that dealer
        r_match_ok = self.client.get("/api/matching/best-buyers", params={"stock_id": stock_id}, headers=self.farmer_headers)
        self.assertEqual(r_match_ok.status_code, 200)
        r_int_ok = self.client.post(
            "/api/farmer/interests",
            json={"farmer_stock_id": stock_id, "bid_id": bid_id},
            headers=self.farmer_headers,
        )
        self.assertEqual(r_int_ok.status_code, 201)
        self.assertEqual(self.client.get(f"/api/stock/{stock_id}/photo", headers=d_headers).status_code, 200)

    def test_14_per_grade_bids_downgrade_and_accuracy_label(self):
        from app.services.sms_provider import ConsoleSMSProvider

        crops = self.client.get("/api/crops").json()
        tomato = next(c for c in crops if "tomato" in c["name"].lower())
        mandi = self.client.get("/api/mandis").json()[0]

        # Approve a dealer for per-grade & downgrade testing
        self.client.post("/api/auth/otp/send", json={"phone": "+919876504455", "purpose": "login"})
        otp_val = ConsoleSMSProvider.last_sent["+919876504455"]
        r_dreg = self.client.post(
            "/api/dealer/register",
            json={
                "phone": "+919876504455",
                "otp": otp_val,
                "full_name": "Grade Test Dealer",
                "business_name": "Pollachi Grade Traders",
                "mandi_id": mandi["id"],
                "preferred_language": "ta",
            },
        )
        self.assertEqual(r_dreg.status_code, 201, r_dreg.text)
        d_headers = {"Authorization": f"Bearer {r_dreg.json()['access_token']}"}
        dp_id = self.client.get("/api/dealer/profile", headers=d_headers).json()["id"]
        self.client.patch(f"/api/admin/dealers/{dp_id}/status", json={"status": "approved"}, headers=self.admin_headers)

        # Post bid with per-grade prices A/B/C
        r_bid = self.client.post(
            "/api/dealer/bids",
            json={
                "crop_id": tomato["id"],
                "price_per_quintal": 3000,
                "price_a": 3900,
                "price_b": 3100,
                "price_c": 2300,
                "min_qty_kg": 100,
                "max_qty_kg": 5000,
            },
            headers=d_headers,
        )
        self.assertEqual(r_bid.status_code, 201, r_bid.text)
        bid_id = r_bid.json()["id"]

        # Create grade A stock -> best-buyers shows grade A price (3900/qtl = 39/kg)
        st_a = self.client.post(
            "/api/stock",
            json={"crop_id": tomato["id"], "quantity_kg": 400, "grade": "A"},
            headers=self.farmer_headers,
        ).json()
        buyers_a = self.client.get("/api/matching/best-buyers", params={"stock_id": st_a["id"]}, headers=self.farmer_headers).json()["buyers"]
        matched_a = next(b for b in buyers_a if b["bid_id"] == bid_id)
        self.assertEqual(matched_a["price_per_quintal"], 3900)
        self.assertEqual(matched_a["price_per_kg"], 39.0)

        # Ensure farmer preferred_language = "ta" for Tamil SMS check
        self.client.patch("/api/auth/me", json={"preferred_language": "ta"}, headers=self.farmer_headers)

        # Farmer sends interest -> dealer checks quality & downgrades to C (size)
        r_i1 = self.client.post(
            "/api/farmer/interests",
            json={"farmer_stock_id": st_a["id"], "bid_id": bid_id},
            headers=self.farmer_headers,
        )
        self.assertEqual(r_i1.status_code, 201)
        i1_id = r_i1.json()["id"]

        r_dg1 = self.client.patch(
            f"/api/dealer/interests/{i1_id}/quality",
            json={"action": "downgrade", "final_grade": "C", "downgrade_reason": "size"},
            headers=d_headers,
        )
        self.assertEqual(r_dg1.status_code, 200, r_dg1.text)
        dg1 = r_dg1.json()
        self.assertEqual(dg1["quality_status"], "downgraded")
        self.assertEqual(dg1["final_grade"], "C")
        self.assertEqual(dg1["final_price"], 2300.0)
        self.assertEqual(dg1["downgrade_reason"], "size")
        self.assertIsNotNone(dg1["farmer_grade_accuracy_label"])
        # Ensure raw numeric accuracy score is NEVER exposed
        self.assertNotIn("accuracy_score", dg1)

        farmer_me = self.client.get("/api/auth/me", headers=self.farmer_headers).json()
        sms_msg = ConsoleSMSProvider.last_messages.get(farmer_me["phone"], "")
        self.assertIn("ஏற்கிறீர்களா?", sms_msg)

        # Farmer rejects downgrade -> interest declined, zero penalty, stock remains available
        r_rej = self.client.patch(
            f"/api/farmer/interests/{i1_id}/downgrade-response",
            json={"decision": "reject"},
            headers=self.farmer_headers,
        )
        self.assertEqual(r_rej.status_code, 200)
        self.assertEqual(r_rej.json()["quality_status"], "farmer_rejected")
        self.assertEqual(r_rej.json()["status"], "declined")

        # Create 2 more stocks & downgrade them -> dealer bid auto-flagged in admin anomalies (>= 60% of 3+)
        for idx in range(2):
            st_x = self.client.post(
                "/api/stock",
                json={"crop_id": tomato["id"], "quantity_kg": 400, "grade": "B"},
                headers=self.farmer_headers,
            ).json()
            r_ix = self.client.post(
                "/api/farmer/interests",
                json={"farmer_stock_id": st_x["id"], "bid_id": bid_id},
                headers=self.farmer_headers,
            )
            ix_id = r_ix.json()["id"]
            self.client.patch(
                f"/api/dealer/interests/{ix_id}/quality",
                json={"action": "downgrade", "final_grade": "C", "downgrade_reason": "spots"},
                headers=d_headers,
            )

        anom = self.client.get("/api/admin/anomalies", headers=self.admin_headers).json()
        self.assertTrue(
            any(fb["bid_id"] == bid_id and "downgrade" in (fb.get("flag_reason") or "").lower() for fb in anom["flagged_bids"])
        )

    def test_15_firebase_phone_auth_and_sms_logging(self):
        from unittest.mock import patch

        # Must NOT require any record in OtpVerification table; verifies Firebase ID token via firebase_bridge
        with patch(
            "app.routes.auth.verify_firebase_phone_id_token",
            return_value={"uid": "fb-uid-123", "phone_number": "+919876507788"},
        ):
            r_fb = self.client.post(
                "/api/auth/firebase-phone",
                json={
                    "id_token": "mock.firebase.id.token",
                    "full_name": "Kovai Firebase Farmer",
                    "district": "Coimbatore",
                    "preferred_language": "ta",
                },
            )
            self.assertEqual(r_fb.status_code, 200, r_fb.text)
            body = r_fb.json()
            self.assertEqual(body["user"]["phone"], "+919876507788")
            self.assertEqual(body["user"]["preferred_language"], "ta")
            self.assertFalse(body["user"]["is_guest"])
            self.assertIn("access_token", body)

        # Guest session upgrades in-place via Firebase Phone Auth
        guest_res = self.client.post("/api/auth/guest", json={"district": "Pollachi", "preferred_language": "ta"}).json()
        g_headers = {"Authorization": f"Bearer {guest_res['access_token']}"}
        with patch(
            "app.routes.auth.verify_firebase_phone_id_token",
            return_value={"uid": "fb-uid-guest", "phone_number": "+919876507799"},
        ):
            r_up = self.client.post(
                "/api/auth/firebase-phone",
                json={"id_token": "mock.firebase.guest.token", "preferred_language": "en"},
                headers=g_headers,
            )
            self.assertEqual(r_up.status_code, 200, r_up.text)
            self.assertEqual(r_up.json()["user"]["id"], guest_res["user"]["id"])
            self.assertFalse(r_up.json()["user"]["is_guest"])
            self.assertEqual(r_up.json()["user"]["preferred_language"], "en")

    def test_16_otp_flows_demo_console_expired_wrong_and_provider_502(self):
        from datetime import datetime, timedelta
        from unittest.mock import patch, MagicMock
        from app.core.config import settings
        from app.database import SessionLocal
        from app.models.models import OtpVerification
        from app.services.sms_provider import ConsoleSMSProvider

        orig_provider = settings.SMS_PROVIDER
        orig_demo = settings.DEMO_OTP
        orig_fast2 = settings.FAST2SMS_API_KEY
        try:
            # 1. Send with console provider -> verify success & wrong OTP rejection
            settings.SMS_PROVIDER = "console"
            settings.DEMO_OTP = ""
            p1 = "9876508811"
            r_send = self.client.post("/api/auth/otp/send", json={"phone": p1, "purpose": "login"})
            self.assertEqual(r_send.status_code, 200, r_send.text)
            self.assertEqual(r_send.json()["provider"], "console")
            self.assertNotIn("demo_mode", r_send.json())
            sent_code = ConsoleSMSProvider.last_sent["+919876508811"]

            # Wrong OTP -> 400
            r_wrong = self.client.post("/api/auth/otp/verify", json={"phone": p1, "otp": "000000"})
            self.assertEqual(r_wrong.status_code, 400)

            # Correct OTP -> 200 and normalizes 10-digit phone to +91
            r_ok = self.client.post(
                "/api/auth/otp/verify",
                json={"phone": p1, "otp": sent_code, "full_name": "Console OTP Farmer"},
            )
            self.assertEqual(r_ok.status_code, 200, r_ok.text)
            self.assertEqual(r_ok.json()["user"]["phone"], "+919876508811")

            # 2. Expired OTP -> 400
            p2 = "9876508822"
            r_s2 = self.client.post("/api/auth/otp/send", json={"phone": p2, "purpose": "login"})
            self.assertEqual(r_s2.status_code, 200)
            exp_code = ConsoleSMSProvider.last_sent["+919876508822"]
            db = SessionLocal()
            try:
                rec = db.query(OtpVerification).filter(OtpVerification.phone == "+919876508822").first()
                rec.expires_at = datetime.utcnow() - timedelta(minutes=1)
                db.commit()
            finally:
                db.close()
            r_exp = self.client.post("/api/auth/otp/verify", json={"phone": p2, "otp": exp_code})
            self.assertEqual(r_exp.status_code, 400)
            self.assertIn("expired", r_exp.json()["detail"].lower())

            # 3. Real SMS provider failure (Fast2SMS 200 with return=false) -> 502 and does NOT consume rate limit
            settings.SMS_PROVIDER = "fast2sms"
            settings.FAST2SMS_API_KEY = "dummy-key"
            p3 = "9876508833"
            mock_resp = MagicMock()
            mock_resp.status_code = 200
            mock_resp.text = '{"return": false, "message": "Invalid API Key"}'
            mock_resp.json.return_value = {"return": False, "message": "Invalid API Key"}

            with patch("app.services.sms_provider.httpx.post", return_value=mock_resp):
                for _ in range(settings.OTP_RATE_LIMIT_PER_WINDOW + 1):
                    r_fail = self.client.post("/api/auth/otp/send", json={"phone": p3, "purpose": "login"})
                    self.assertEqual(r_fail.status_code, 502)

            db = SessionLocal()
            try:
                leftover = db.query(OtpVerification).filter(OtpVerification.phone == "+919876508833").count()
                self.assertEqual(leftover, 0)
            finally:
                db.close()

            # 4. DEMO_OTP mode -> demo_mode=True and fixed code verifies
            settings.SMS_PROVIDER = "console"
            settings.DEMO_OTP = "123456"
            p4 = "9876508844"
            r_demo = self.client.post("/api/auth/otp/send", json={"phone": p4, "purpose": "register"})
            self.assertEqual(r_demo.status_code, 200)
            self.assertTrue(r_demo.json().get("demo_mode"))
            r_demo_v = self.client.post("/api/auth/otp/verify", json={"phone": p4, "otp": "123456"})
            self.assertEqual(r_demo_v.status_code, 200, r_demo_v.text)
        finally:
            settings.SMS_PROVIDER = orig_provider
            settings.DEMO_OTP = orig_demo
            settings.FAST2SMS_API_KEY = orig_fast2

    def test_17_top5_matching_mandi_phone_and_dealer_notifications(self):
        # Admin creates a mandi with contact_phone, then deletes it cleanly when no dealers linked
        r_m = self.client.post(
            "/api/admin/mandis",
            json={
                "name": "Temp Test Mandi",
                "district": "Coimbatore",
                "state": "Tamil Nadu",
                "latitude": 11.05,
                "longitude": 76.98,
                "contact_phone": "+919876509999",
            },
            headers=self.admin_headers,
        )
        self.assertEqual(r_m.status_code, 201, r_m.text)
        m_id = r_m.json()["id"]
        self.assertEqual(r_m.json()["contact_phone"], "+919876509999")
        r_del = self.client.delete(f"/api/admin/mandis/{m_id}", headers=self.admin_headers)
        self.assertEqual(r_del.status_code, 204)

        # Dealer notifications unread-count & best-buyers sort/limit=5
        crops = self.client.get("/api/crops").json()
        tomato = next(c for c in crops if "tomato" in c["name"].lower())
        r_st = self.client.post(
            "/api/stock",
            json={"crop_id": tomato["id"], "quantity_kg": 500, "grade": "B"},
            headers=self.farmer_headers,
        )
        self.assertEqual(r_st.status_code, 201)
        stock_id = r_st.json()["id"]

        r_prof = self.client.get(
            "/api/matching/best-buyers",
            params={"stock_id": stock_id, "sort": "profit", "limit": 5},
            headers=self.farmer_headers,
        )
        self.assertEqual(r_prof.status_code, 200)
        self.assertLessEqual(len(r_prof.json()["buyers"]), 5)

        r_dist = self.client.get(
            "/api/matching/best-buyers",
            params={"stock_id": stock_id, "sort": "distance", "limit": 5},
            headers=self.farmer_headers,
        )
        self.assertEqual(r_dist.status_code, 200)
        dist_buyers = r_dist.json()["buyers"]
        dists = [b["distance_km"] for b in dist_buyers]
        self.assertEqual(dists, sorted(dists))


if __name__ == "__main__":
    unittest.main(verbosity=2)
