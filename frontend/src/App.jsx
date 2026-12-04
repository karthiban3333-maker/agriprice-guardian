import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { PreferencesProvider } from "./context/PreferencesContext";
import { OfflineProvider } from "./context/OfflineContext";
import { LoadingState } from "./components/UI";

// Public & Auth
import LandingPage from "./pages/public/LandingPage";
import AboutPage from "./pages/public/AboutPage";
import FeaturesPage from "./pages/public/FeaturesPage";
import FarmerLoginPage from "./pages/auth/FarmerLoginPage";
import FarmerRegisterPage from "./pages/auth/FarmerRegisterPage";
import AdminLoginPage from "./pages/auth/AdminLoginPage";

// Layouts
import FarmerLayout from "./layouts/FarmerLayout";
import AdminLayout from "./layouts/AdminLayout";

// Farmer Pages
import FarmerOverviewPage from "./pages/farmer/FarmerOverviewPage";
import NearbyMandisPage from "./pages/farmer/NearbyMandisPage";
import MarketPricesPage from "./pages/farmer/MarketPricesPage";
import PriceComparisonPage from "./pages/farmer/PriceComparisonPage";
import PricePredictionPage from "./pages/farmer/PricePredictionPage";
import ProfitCalculatorPage from "./pages/farmer/ProfitCalculatorPage";
import GlutDetectionPage from "./pages/farmer/GlutDetectionPage";
import PriceAlertsPage from "./pages/farmer/PriceAlertsPage";
import NotificationsPage from "./pages/farmer/NotificationsPage";
import MyCropsPage from "./pages/farmer/MyCropsPage";
import ProfilePage from "./pages/farmer/ProfilePage";
import SellOrHoldAdvisorPage from "./pages/farmer/SellOrHoldAdvisorPage";
import SharedTransportPage from "./pages/farmer/SharedTransportPage";

// Admin Pages
import AdminOverviewPage from "./pages/admin/AdminOverviewPage";
import AdminFarmersPage from "./pages/admin/AdminFarmersPage";
import AdminCropsPage from "./pages/admin/AdminCropsPage";
import AdminMandisPage from "./pages/admin/AdminMandisPage";
import AdminPricesPage from "./pages/admin/AdminPricesPage";
import AdminImportPage from "./pages/admin/AdminImportPage";
import AdminVerificationPage from "./pages/admin/AdminVerificationPage";
import AdminAnomaliesPage from "./pages/admin/AdminAnomaliesPage";
import AdminAlertsPage from "./pages/admin/AdminAlertsPage";
import AdminReportsPage from "./pages/admin/AdminReportsPage";
import AdminSettingsPage from "./pages/admin/AdminSettingsPage";

function RoleRoute({ allowedRole, redirectTo, children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingState message="Verifying session..." />;
  if (!user) return <Navigate to={redirectTo} replace />;
  if (user.role !== allowedRole) {
    return <Navigate to={user.role === "admin" ? "/admin" : "/farmer"} replace />;
  }
  return children;
}

export default function App() {
  return (
    <PreferencesProvider>
      <OfflineProvider>
        <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/features" element={<FeaturesPage />} />
            <Route path="/login" element={<FarmerLoginPage />} />
            <Route path="/register" element={<FarmerRegisterPage />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />

            {/* Farmer Protected Routes */}
            <Route
              path="/farmer"
              element={
                <RoleRoute allowedRole="farmer" redirectTo="/login">
                  <FarmerLayout />
                </RoleRoute>
              }
            >
              <Route index element={<FarmerOverviewPage />} />
              <Route path="advisor" element={<SellOrHoldAdvisorPage />} />
              <Route path="nearby-mandis" element={<NearbyMandisPage />} />
              <Route path="prices" element={<MarketPricesPage />} />
              <Route path="compare" element={<PriceComparisonPage />} />
              <Route path="predictions" element={<PricePredictionPage />} />
              <Route path="calculator" element={<ProfitCalculatorPage />} />
              <Route path="glut-detection" element={<GlutDetectionPage />} />
              <Route path="alerts" element={<PriceAlertsPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="shared-transport" element={<SharedTransportPage />} />
              <Route path="crops" element={<MyCropsPage />} />
              <Route path="profile" element={<ProfilePage />} />
            </Route>

            {/* Admin Protected Routes */}
            <Route
              path="/admin"
              element={
                <RoleRoute allowedRole="admin" redirectTo="/admin/login">
                  <AdminLayout />
                </RoleRoute>
              }
            >
              <Route index element={<AdminOverviewPage />} />
              <Route path="farmers" element={<AdminFarmersPage />} />
              <Route path="crops" element={<AdminCropsPage />} />
              <Route path="mandis" element={<AdminMandisPage />} />
              <Route path="prices" element={<AdminPricesPage />} />
              <Route path="import" element={<AdminImportPage />} />
              <Route path="verification" element={<AdminVerificationPage />} />
              <Route path="anomalies" element={<AdminAnomaliesPage />} />
              <Route path="alerts" element={<AdminAlertsPage />} />
              <Route path="reports" element={<AdminReportsPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
    </OfflineProvider>
    </PreferencesProvider>
  );
}
