import os
import sys
from pathlib import Path
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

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


if __name__ == "__main__":
    unittest.main(verbosity=2)
