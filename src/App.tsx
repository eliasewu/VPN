import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { DataProvider } from './contexts/DataContext';
import { WebSocketProvider } from './contexts/WebSocketContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { CommandPaletteProvider, useCommandPalette } from './contexts/CommandPaletteContext';
import CommandPalette from './components/CommandPalette';
import ToastContainer from './components/ToastContainer';
import Layout from './components/Layout';
import ClientLayout from './components/ClientLayout';

// ── Lazy-loaded page components (code-split per route) ──

// Public pages
const LandingPage = lazy(() => import('./components/LandingPage'));
const Login = lazy(() => import('./components/Login'));
const Register = lazy(() => import('./components/Register'));
const VerifyEmail = lazy(() => import('./components/VerifyEmail'));
const ForgotPassword = lazy(() => import('./components/ForgotPassword'));
const ResetPassword = lazy(() => import('./components/ResetPassword'));

// Admin pages
const Dashboard = lazy(() => import('./components/Dashboard'));
const TenantsPage = lazy(() => import('./components/TenantsPage'));
const IpManager = lazy(() => import('./components/IpManager'));
const BangladeshNumbers = lazy(() => import('./components/BangladeshNumbers'));
const Extensions = lazy(() => import('./components/Extensions'));
const CarrierManager = lazy(() => import('./components/CarrierManager'));
const BillingRates = lazy(() => import('./components/BillingRates'));
const CallRecords = lazy(() => import('./components/CallRecords'));
const WireGuard = lazy(() => import('./components/WireGuard'));
const PortScanner = lazy(() => import('./components/PortScanner'));
const OVHRelay = lazy(() => import('./components/OVHRelay'));
const DeviceManager = lazy(() => import('./components/DeviceManager'));
const AdminSms = lazy(() => import('./components/AdminSms'));
const AdminKyc = lazy(() => import('./components/AdminKyc'));
const Settings = lazy(() => import('./components/Settings'));
const SiteMap = lazy(() => import('./components/SiteMap'));
const Promotions = lazy(() => import('./components/Promotions'));

// Client portal pages
const ClientDashboard = lazy(() => import('./components/ClientDashboard'));
const ClientDownloads = lazy(() => import('./components/ClientDownloads'));
const ClientSms = lazy(() => import('./components/ClientSms'));
const ClientBilling = lazy(() => import('./components/ClientBilling'));
const ServiceRates = lazy(() => import('./components/ServiceRates'));
const ClientSettings = lazy(() => import('./components/ClientSettings'));
const ClientSipSettings = lazy(() => import('./components/ClientSipSettings'));
const ClientActiveCalls = lazy(() => import('./components/ClientActiveCalls'));
const ClientCdr = lazy(() => import('./components/ClientCdr'));
const ClientCarrier = lazy(() => import('./components/ClientCarrier'));
const ClientOptimization = lazy(() => import('./components/ClientOptimization'));
const ClientSipRegistration = lazy(() => import('./components/ClientSipRegistration'));
const ClientSipTrunk = lazy(() => import('./components/ClientSipTrunk'));
const ClientRegistrar = lazy(() => import('./components/ClientRegistrar'));
const ClientDialPlan = lazy(() => import('./components/ClientDialPlan'));
const ClientGateway = lazy(() => import('./components/ClientGateway'));
const ClientPortLink = lazy(() => import('./components/ClientPortLink'));
const KycUpload = lazy(() => import('./components/KycUpload'));
const OrderConfirmation = lazy(() => import('./components/OrderConfirmation'));
const OrderHistory = lazy(() => import('./components/OrderHistory'));
const CreateServer = lazy(() => import('./components/CreateServer'));

// Legal pages
const TermsOfService = lazy(() => import('./components/TermsOfService'));
const PrivacyPolicy = lazy(() => import('./components/PrivacyPolicy'));
const ContactPage = lazy(() => import('./components/ContactPage'));

// ── Loading fallback ──

function PageLoader() {
  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-2 border-cyan-500/30 border-t-cyan-500 rounded-full animate-spin" />
        <span className="text-xs text-slate-500 font-medium">Loading…</span>
      </div>
    </div>
  );
}

// ── Wrappers ──

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <PageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  if (isLoading) return <PageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user?.role !== 'super_admin' && user?.role !== 'tenant_admin') return <Navigate to="/portal" replace />;
  return <>{children}</>;
}

// ── Routes ──

function AppRoutes() {
  const { isAuthenticated, isSuperAdmin, isLoading } = useAuth();

  if (isLoading) return <PageLoader />;

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Public */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={
          isAuthenticated ? (isSuperAdmin ? <Navigate to="/admin" replace /> : <Navigate to="/portal" replace />) : <Login />
        } />
        <Route path="/register" element={
          isAuthenticated ? (isSuperAdmin ? <Navigate to="/admin" replace /> : <Navigate to="/portal" replace />) : <Register />
        } />

        {/* Admin Panel */}
        <Route path="/admin" element={<AdminRoute><Layout><Dashboard /></Layout></AdminRoute>} />
        <Route path="/admin/" element={<AdminRoute><Layout><Dashboard /></Layout></AdminRoute>} />
        <Route path="/admin/tenants" element={<AdminRoute><Layout><TenantsPage /></Layout></AdminRoute>} />
        <Route path="/admin/ips" element={<AdminRoute><Layout><IpManager /></Layout></AdminRoute>} />
        <Route path="/admin/bangladesh" element={<AdminRoute><Layout><BangladeshNumbers /></Layout></AdminRoute>} />
        <Route path="/admin/extensions" element={<AdminRoute><Layout><Extensions /></Layout></AdminRoute>} />
        <Route path="/admin/carriers" element={<AdminRoute><Layout><CarrierManager /></Layout></AdminRoute>} />
        <Route path="/admin/billing" element={<AdminRoute><Layout><BillingRates /></Layout></AdminRoute>} />
        <Route path="/admin/calls" element={<AdminRoute><Layout><CallRecords /></Layout></AdminRoute>} />
        <Route path="/admin/wireguard" element={<AdminRoute><Layout><WireGuard /></Layout></AdminRoute>} />
        <Route path="/admin/ports" element={<AdminRoute><Layout><PortScanner /></Layout></AdminRoute>} />
        <Route path="/admin/ovh" element={<AdminRoute><Layout><OVHRelay /></Layout></AdminRoute>} />
        <Route path="/admin/devices" element={<AdminRoute><Layout><DeviceManager /></Layout></AdminRoute>} />
        <Route path="/admin/sms" element={<AdminRoute><Layout><AdminSms /></Layout></AdminRoute>} />
        <Route path="/admin/kyc" element={<AdminRoute><Layout><AdminKyc /></Layout></AdminRoute>} />          <Route path="/admin/settings" element={<AdminRoute><Layout><Settings /></Layout></AdminRoute>} />
          <Route path="/admin/promotions" element={<AdminRoute><Layout><Promotions /></Layout></AdminRoute>} />
        <Route path="/admin/site-map" element={<AdminRoute><Layout><SiteMap /></Layout></AdminRoute>} />

        {/* Client Portal */}
        <Route path="/portal" element={<ProtectedRoute><ClientLayout><ClientDashboard /></ClientLayout></ProtectedRoute>} />
        <Route path="/portal/downloads" element={<ProtectedRoute><ClientLayout><ClientDownloads /></ClientLayout></ProtectedRoute>} />
        <Route path="/portal/sms" element={<ProtectedRoute><ClientLayout><ClientSms /></ClientLayout></ProtectedRoute>} />
        <Route path="/portal/billing" element={<ProtectedRoute><ClientLayout><ClientBilling /></ClientLayout></ProtectedRoute>} />
        <Route path="/portal/rates" element={<ProtectedRoute><ClientLayout><ServiceRates /></ClientLayout></ProtectedRoute>} />
        <Route path="/portal/settings" element={<ProtectedRoute><ClientLayout><ClientSettings /></ClientLayout></ProtectedRoute>} />
        <Route path="/portal/sip-settings" element={<ProtectedRoute><ClientLayout><ClientSipSettings /></ClientLayout></ProtectedRoute>} />
        <Route path="/portal/active-calls" element={<ProtectedRoute><ClientLayout><ClientActiveCalls /></ClientLayout></ProtectedRoute>} />
        <Route path="/portal/cdr" element={<ProtectedRoute><ClientLayout><ClientCdr /></ClientLayout></ProtectedRoute>} />
        <Route path="/portal/carriers" element={<ProtectedRoute><ClientLayout><ClientCarrier /></ClientLayout></ProtectedRoute>} />
        <Route path="/portal/optimization" element={<ProtectedRoute><ClientLayout><ClientOptimization /></ClientLayout></ProtectedRoute>} />
        <Route path="/portal/sip-registration" element={<ProtectedRoute><ClientLayout><ClientSipRegistration /></ClientLayout></ProtectedRoute>} />
        <Route path="/portal/sip-trunk" element={<ProtectedRoute><ClientLayout><ClientSipTrunk /></ClientLayout></ProtectedRoute>} />
        <Route path="/portal/registrar" element={<ProtectedRoute><ClientLayout><ClientRegistrar /></ClientLayout></ProtectedRoute>} />
        <Route path="/portal/dialplan" element={<ProtectedRoute><ClientLayout><ClientDialPlan /></ClientLayout></ProtectedRoute>} />
        <Route path="/portal/gateway" element={<ProtectedRoute><ClientLayout><ClientGateway /></ClientLayout></ProtectedRoute>} />
        <Route path="/portal/port-links" element={<ProtectedRoute><ClientLayout><ClientPortLink /></ClientLayout></ProtectedRoute>} />
        <Route path="/portal/kyc" element={<ProtectedRoute><ClientLayout><KycUpload /></ClientLayout></ProtectedRoute>} />
        <Route path="/portal/order-confirmation" element={<ProtectedRoute><OrderConfirmation /></ProtectedRoute>} />
        <Route path="/portal/orders" element={<ProtectedRoute><ClientLayout><OrderHistory /></ClientLayout></ProtectedRoute>} />
        <Route path="/portal/create-server" element={<ProtectedRoute><ClientLayout><CreateServer /></ClientLayout></ProtectedRoute>} />

        {/* Email Verification */}
        <Route path="/verify-email" element={<VerifyEmail />} />

        {/* Password Reset */}
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        {/* Legal */}
        <Route path="/terms" element={<TermsOfService />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/contact" element={<ContactPage />} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

// ── Global Ctrl+K handler ──
function GlobalShortcuts() {
  const { toggle } = useCommandPalette();
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [toggle]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <WebSocketProvider>
          <NotificationProvider>
            <CommandPaletteProvider>
              <DataProvider>
                <GlobalShortcuts />
                <AppRoutes />
                <CommandPalette />
                <ToastContainer />
              </DataProvider>
            </CommandPaletteProvider>
          </NotificationProvider>
        </WebSocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
