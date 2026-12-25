import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout/Layout';
import { useAuth } from './context/AuthContext';
import { useAdmin } from './context/AdminAuthContext';

// Core pages
const Landing = lazy(() => import('./pages/Landing'));
const Home = lazy(() => import('./pages/Home'));
const Announcements = lazy(() => import('./pages/Announcements'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'));
const TermsOfService = lazy(() => import('./pages/TermsOfService'));
const Favorites = lazy(() => import('./pages/Favorites'));
const Settings = lazy(() => import('./pages/Settings'));

// Housing
const HousingList = lazy(() => import('./pages/Housing/HousingList'));
const HousingDetail = lazy(() => import('./pages/Housing/HousingDetail'));
const AddHousing = lazy(() => import('./pages/Housing/AddHousing'));

// Marketplace
const MarketplaceList = lazy(() => import('./pages/Marketplace/MarketplaceList'));
const ProductDetail = lazy(() => import('./pages/Marketplace/ProductDetail'));
const AddProduct = lazy(() => import('./pages/Marketplace/AddProduct'));

// Budgeting
const BudgetDashboard = lazy(() => import('./pages/Budgeting/BudgetDashboard'));
const Insights = lazy(() => import('./pages/Budgeting/Insights'));

// Community
const CommunityList = lazy(() => import('./pages/Community/CommunityList'));
const GroupDetail = lazy(() => import('./pages/Community/GroupDetail'));
const CreateGroup = lazy(() => import('./pages/Community/CreateGroup'));

// Services
const ServicesHome = lazy(() => import('./pages/Services/ServicesHome'));
const Immigration = lazy(() => import('./pages/Services/Immigration'));
const Banking = lazy(() => import('./pages/Services/Banking'));
const SimCard = lazy(() => import('./pages/Services/SimCard'));
const Healthcare = lazy(() => import('./pages/Services/Healthcare'));
const Language = lazy(() => import('./pages/Services/Language'));
const Transport = lazy(() => import('./pages/Services/Transport'));

// Verification
const Verification = lazy(() => import('./pages/Verification'));

// Premium
const Premium = lazy(() => import('./pages/Premium'));

// Referrals & Earn
const Referrals = lazy(() => import('./pages/Referrals'));

// Opportunities
const OpportunitiesList = lazy(() => import('./pages/Opportunities/OpportunitiesList'));
const OpportunityDetail = lazy(() => import('./pages/Opportunities/OpportunityDetail'));
const AddOpportunity = lazy(() => import('./pages/Opportunities/AddOpportunity'));

// Events
const EventsList = lazy(() => import('./pages/Events/EventsList'));
const EventDetail = lazy(() => import('./pages/Events/EventDetail'));

// Admin
const AdminLogin = lazy(() => import('./pages/Admin/AdminLogin'));
const AdminForgotPassword = lazy(() => import('./pages/Admin/AdminForgotPassword'));
const AdminLayout = lazy(() => import('./pages/Admin/AdminLayout'));
const AdminOverview = lazy(() => import('./pages/Admin/AdminOverview'));
const AdminUsers = lazy(() => import('./pages/Admin/AdminUsers'));
const AdminVerifications = lazy(() => import('./pages/Admin/AdminVerifications'));
const AdminHousing = lazy(() => import('./pages/Admin/AdminHousing'));
const AdminMarketplace = lazy(() => import('./pages/Admin/AdminMarketplace'));
const AdminBudgeting = lazy(() => import('./pages/Admin/AdminBudgeting'));
const AdminPremium = lazy(() => import('./pages/Admin/AdminPremium'));
const AdminPayments = lazy(() => import('./pages/Admin/AdminPayments'));
const AdminOpportunities = lazy(() => import('./pages/Admin/AdminOpportunities'));
const AdminServices = lazy(() => import('./pages/Admin/AdminServices'));
const AdminCommunities = lazy(() => import('./pages/Admin/AdminCommunities'));
const AdminEvents = lazy(() => import('./pages/Admin/AdminEvents'));
const AdminReports = lazy(() => import('./pages/Admin/AdminReports'));
const AdminAnnouncements = lazy(() => import('./pages/Admin/AdminAnnouncements'));
const AdminAnalytics = lazy(() => import('./pages/Admin/AdminAnalytics'));
const AdminNotifications = lazy(() => import('./pages/Admin/AdminNotifications'));
const AdminAuditLogs = lazy(() => import('./pages/Admin/AdminAuditLogs'));
const AdminSettings = lazy(() => import('./pages/Admin/AdminSettings'));
const AdminSecurity = lazy(() => import('./pages/Admin/AdminSecurity'));

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function RootHome() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return isAuthenticated ? <Layout /> : <Landing />;
}

function AdminProtectedRoute({ children }) {
  const { isAdminAuthenticated, loading } = useAdmin();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAdminAuthenticated) {
    return <Navigate to="/admin/login" replace />;
  }

  return children;
}

export default function App() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#f0f4f8] dark:bg-slate-900">
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
            <p className="text-xs font-semibold text-slate-500">Loading Student Hub Rwanda...</p>
          </div>
        </div>
      }
    >
      <Routes>
        {/* Auth & public routes */}
        <Route path="/welcome" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        <Route path="/terms" element={<TermsOfService />} />
        <Route path="/terms-of-service" element={<TermsOfService />} />

        {/* Admin routes */}
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin/forgot-password" element={<AdminForgotPassword />} />
        <Route
          path="/admin"
          element={
            <AdminProtectedRoute>
              <AdminLayout />
            </AdminProtectedRoute>
          }
        >
          <Route index element={<AdminOverview />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="verifications" element={<AdminVerifications />} />
          <Route path="housing" element={<AdminHousing />} />
          <Route path="marketplace" element={<AdminMarketplace />} />
          <Route path="budgeting" element={<AdminBudgeting />} />
          <Route path="communities" element={<AdminCommunities />} />
          <Route path="services" element={<AdminServices />} />
          <Route path="opportunities" element={<AdminOpportunities />} />
          <Route path="events" element={<AdminEvents />} />
          <Route path="reports" element={<AdminReports />} />
          <Route path="premium" element={<AdminPremium />} />
          <Route path="announcements" element={<AdminAnnouncements />} />
          <Route path="payments" element={<AdminPayments />} />
          <Route path="analytics" element={<AdminAnalytics />} />
          <Route path="notifications" element={<AdminNotifications />} />
          <Route path="audit-logs" element={<AdminAuditLogs />} />
          <Route path="settings" element={<AdminSettings />} />
          <Route path="security" element={<AdminSecurity />} />
        </Route>

        {/* Root shows public first screen when signed out, and dashboard layout when signed in */}
        <Route path="/" element={<RootHome />}>
          <Route index element={<Home />} />
        </Route>

        {/* Protected App Routes */}
        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          {/* Announcements */}
          <Route path="announcements" element={<Announcements />} />

          {/* 1. Housing */}
          <Route path="housing" element={<HousingList />} />
          <Route path="housing/:id" element={<HousingDetail />} />
          <Route path="housing/add" element={<AddHousing />} />

          {/* 1b. Sales (redirect to Housing For Sale tab) */}
          <Route path="sales" element={<Navigate to="/housing?type=sale" replace />} />

          {/* 2. Marketplace */}
          <Route path="marketplace" element={<MarketplaceList />} />
          <Route path="marketplace/:id" element={<ProductDetail />} />
          <Route path="marketplace/add" element={<AddProduct />} />

          {/* 3. Budgeting */}
          <Route path="budgeting" element={<BudgetDashboard />} />
          <Route path="budgeting/insights" element={<Insights />} />

          {/* 4. Community */}
          <Route path="community" element={<CommunityList />} />
          <Route path="community/:id" element={<GroupDetail />} />
          <Route path="community/create" element={<CreateGroup />} />

          {/* 5. Services */}
          <Route path="services" element={<ServicesHome />} />
          <Route path="services/immigration" element={<Immigration />} />
          <Route path="services/banking" element={<Banking />} />
          <Route path="services/simcard" element={<SimCard />} />
          <Route path="services/healthcare" element={<Healthcare />} />
          <Route path="services/language" element={<Language />} />
          <Route path="services/transport" element={<Transport />} />

          {/* 5b. Payment (redirect to consolidated Premium & Payments page) */}
          <Route path="payment" element={<Navigate to="/premium" replace />} />

          {/* 5c. Verification */}
          <Route path="verification" element={<Verification />} />

          {/* 5d. Premium */}
          <Route path="premium" element={<Premium />} />

          {/* 5e. Referrals & Earn */}
          <Route path="referrals" element={<Referrals />} />

          {/* 6. Opportunities */}
          <Route path="opportunities" element={<OpportunitiesList />} />
          <Route path="opportunities/:id" element={<OpportunityDetail />} />
          <Route path="opportunities/add" element={<AddOpportunity />} />

          {/* 6b. Events */}
          <Route path="events" element={<EventsList />} />
          <Route path="events/:id" element={<EventDetail />} />

          {/* Saved / Favorites */}
          <Route path="favorites" element={<Favorites />} />

          {/* Settings */}
          <Route path="settings" element={<Settings />} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
