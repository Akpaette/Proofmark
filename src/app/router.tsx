import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './providers/AuthProvider';
import { LoadingState } from '../components/ui/StatePrimitives';
import { LoginPage } from '../features/auth/LoginPage';
import { RegisterRetailerPage } from '../features/auth/RegisterRetailerPage';
import { BusinessSetupPage } from '../features/onboarding/BusinessSetupPage';
import { RetailerDashboardPage } from '../features/retailer-dashboard/RetailerDashboardPage';
import { CataloguePage } from '../features/catalogue/CataloguePage';
import { NewSalePage } from '../features/checkout/NewSalePage';
import { ScannerPage } from '../features/scanner/ScannerPage';
import { PublicReceiptPage } from '../features/customer-portal/PublicReceiptPage';
import { ProductPassportPage } from '../features/customer-portal/ProductPassportPage';
import { AdminDashboardPage } from '../features/admin/AdminDashboardPage';

const RequireRetailerAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, retailer, loading } = useAuth();
  if (loading) return <LoadingState label="Checking session..." />;
  if (!user) return <Navigate to="/login" replace />;
  // Platform administrators may also own a retailer account. Do not block
  // retailer routes when an active business membership is present.
  if (!retailer) return <Navigate to="/admin" replace />;
  return <>{children}</>;
};

const RequirePlatformAdmin: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingState label="Verifying administrator access..." />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.app_metadata?.platform_role !== 'admin') return <Navigate to="/app/dashboard" replace />;
  return <>{children}</>;
};

export const AppRouter: React.FC = () => (
  <BrowserRouter basename={import.meta.env.BASE_URL}>
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterRetailerPage />} />
      <Route path="/admin" element={<RequirePlatformAdmin><AdminDashboardPage /></RequirePlatformAdmin>} />
      <Route path="/scan" element={<ScannerPage />} />
      <Route path="/r/:publicToken" element={<PublicReceiptPage />} />
      <Route path="/p/:passportToken" element={<ProductPassportPage />} />
      <Route path="/app/setup" element={<RequireRetailerAuth><BusinessSetupPage /></RequireRetailerAuth>} />
      <Route path="/app/dashboard" element={<RequireRetailerAuth><RetailerDashboardPage /></RequireRetailerAuth>} />
      <Route path="/app/catalogue" element={<RequireRetailerAuth><CataloguePage /></RequireRetailerAuth>} />
      <Route path="/app/sales/new" element={<RequireRetailerAuth><NewSalePage /></RequireRetailerAuth>} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  </BrowserRouter>
);
