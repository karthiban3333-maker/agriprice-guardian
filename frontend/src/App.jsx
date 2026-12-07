import React, { Suspense, lazy, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { PreferencesProvider } from "./context/PreferencesContext";
import { OfflineProvider } from "./context/OfflineContext";
import { LoadingState } from "./components/UI";
import LanguagePickerOverlay from "./components/LanguagePickerOverlay";
import { warmUpBackend } from "./services/api";

// Public & Auth (lightweight entry routes)
import LandingPage from "./pages/public/LandingPage";
import AboutPage from "./pages/public/AboutPage";
import FeaturesPage from "./pages/public/FeaturesPage";
import QrSharePage from "./pages/public/QrSharePage";
import FarmerLoginPage from "./pages/auth/FarmerLoginPage";
import FarmerRegisterPage from "./pages/auth/FarmerRegisterPage";
import DealerLoginPage from "./pages/auth/DealerLoginPage";
import DealerRegisterPage from "./pages/auth/DealerRegisterPage";
import AdminLoginPage from "./pages/auth/AdminLoginPage";

// Lazy-loaded Layouts & Role Pages (keeps landing page bundle small & fast on mobile)
const FarmerLayout = lazy(() => import("./layouts/FarmerLayout"));
const DealerLayout = lazy(() => import("./layouts/DealerLayout"));
const AdminLayout = lazy(() => import("./layouts/AdminLayout"));

const FarmerHomePage = lazy(() => import("./pages/farmer/FarmerHomePage"));
const FarmerSellWizardPage = lazy(() => import("./pages/farmer/FarmerSellWizardPage"));
const FarmerMorePage = lazy(() => import("./pages/farmer/FarmerMorePage"));
const FarmerOverviewPage = lazy(() => import("./pages/farmer/FarmerOverviewPage"));
const NearbyMandisPage = lazy(() => import("./pages/farmer/NearbyMandisPage"));
const MarketPricesPage = lazy(() => import("./pages/farmer/MarketPricesPage"));
const PriceComparisonPage = lazy(() => import("./pages/farmer/PriceComparisonPage"));
const PricePredictionPage = lazy(() => import("./pages/farmer/PricePredictionPage"));
const ProfitCalculatorPage = lazy(() => import("./pages/farmer/ProfitCalculatorPage"));
const GlutDetectionPage = lazy(() => import("./pages/farmer/GlutDetectionPage"));
const PriceAlertsPage = lazy(() => import("./pages/farmer/PriceAlertsPage"));
const NotificationsPage = lazy(() => import("./pages/farmer/NotificationsPage"));
const MyCropsPage = lazy(() => import("./pages/farmer/MyCropsPage"));
const ProfilePage = lazy(() => import("./pages/farmer/ProfilePage"));
const SellOrHoldAdvisorPage = lazy(() => import("./pages/farmer/SellOrHoldAdvisorPage"));
const SharedTransportPage = lazy(() => import("./pages/farmer/SharedTransportPage"));
const MyStockPage = lazy(() => import("./pages/farmer/MyStockPage"));
const BestBuyersPage = lazy(() => import("./pages/farmer/BestBuyersPage"));

const DealerBidsPage = lazy(() => import("./pages/dealer/DealerBidsPage"));
const DealerStockSearchPage = lazy(() => import("./pages/dealer/DealerStockSearchPage"));
const DealerInterestsPage = lazy(() => import("./pages/dealer/DealerInterestsPage"));
const DealerProfilePage = lazy(() => import("./pages/dealer/DealerProfilePage"));

const AdminOverviewPage = lazy(() => import("./pages/admin/AdminOverviewPage"));
const AdminFarmersPage = lazy(() => import("./pages/admin/AdminFarmersPage"));
const AdminDealersPage = lazy(() => import("./pages/admin/AdminDealersPage"));
const AdminCropsPage = lazy(() => import("./pages/admin/AdminCropsPage"));
const AdminMandisPage = lazy(() => import("./pages/admin/AdminMandisPage"));
const AdminPricesPage = lazy(() => import("./pages/admin/AdminPricesPage"));
const AdminImportPage = lazy(() => import("./pages/admin/AdminImportPage"));
const AdminVerificationPage = lazy(() => import("./pages/admin/AdminVerificationPage"));
const AdminAnomaliesPage = lazy(() => import("./pages/admin/AdminAnomaliesPage"));
const AdminAlertsPage = lazy(() => import("./pages/admin/AdminAlertsPage"));
const AdminReportsPage = lazy(() => import("./pages/admin/AdminReportsPage"));
const AdminSettingsPage = lazy(() => import("./pages/admin/AdminSettingsPage"));

function RoleRoute({ allowedRole, redirectTo, allowGuest = false, children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingState />;
  if (!user) {
    if (allowGuest) return children;
    return <Navigate to={redirectTo} replace />;
  }
  if (user.role !== allowedRole) {
    const dest = user.role === "admin" ? "/admin" : user.role === "dealer" ? "/dealer" : "/farmer";
    return <Navigate to={dest} replace />;
  }
  return children;
}

export default function App() {
  useEffect(() => {
    warmUpBackend();
  }, []);

  return (
    <PreferencesProvider>
      <OfflineProvider>
        <AuthProvider>
          <ToastProvider>
            <BrowserRouter>
              <LanguagePickerOverlay />
              <Suspense fallback={<LoadingState />}>
                <Routes>
                  {/* Public Routes */}
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/features" element={<FeaturesPage />} />
                  <Route path="/qr" element={<QrSharePage />} />
                  <Route path="/login" element={<FarmerLoginPage />} />
                  <Route path="/register" element={<FarmerRegisterPage />} />
                  <Route path="/dealer/login" element={<DealerLoginPage />} />
                  <Route path="/dealer/register" element={<DealerRegisterPage />} />
                  <Route path="/admin/login" element={<AdminLoginPage />} />

                  {/* Farmer Routes (open to guests with zero signup; auth actions prompt OTP) */}
                  <Route
                    path="/farmer"
                    element={
                      <RoleRoute allowedRole="farmer" redirectTo="/login" allowGuest>
                        <FarmerLayout />
                      </RoleRoute>
                    }
                  >
                    <Route index element={<FarmerHomePage />} />
                    <Route path="sell" element={<FarmerSellWizardPage />} />
                    <Route path="more" element={<FarmerMorePage />} />
                    <Route path="overview" element={<FarmerOverviewPage />} />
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
                    <Route path="stock" element={<MyStockPage />} />
                    <Route path="best-buyers" element={<BestBuyersPage />} />
                    <Route path="crops" element={<MyCropsPage />} />
                    <Route path="profile" element={<ProfilePage />} />
                  </Route>

                  {/* Mandi Dealer Protected Routes */}
                  <Route
                    path="/dealer"
                    element={
                      <RoleRoute allowedRole="dealer" redirectTo="/dealer/login">
                        <DealerLayout />
                      </RoleRoute>
                    }
                  >
                    <Route index element={<DealerBidsPage />} />
                    <Route path="stock-search" element={<DealerStockSearchPage />} />
                    <Route path="interests" element={<DealerInterestsPage />} />
                    <Route path="profile" element={<DealerProfilePage />} />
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
                    <Route path="dealers" element={<AdminDealersPage />} />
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
              </Suspense>
            </BrowserRouter>
          </ToastProvider>
        </AuthProvider>
      </OfflineProvider>
    </PreferencesProvider>
  );
}
