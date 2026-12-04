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


if __name__ == "__main__":
    unittest.main(verbosity=2)
