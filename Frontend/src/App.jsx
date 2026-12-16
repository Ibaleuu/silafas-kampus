import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
import { ProtectedRoute } from './routes/ProtectedRoute';

import { Navbar } from './components/common/Navbar';
import { Sidebar } from './components/common/Sidebar';

import { Landing } from './pages/Landing';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { StudentDashboard } from './pages/StudentDashboard';
import { CreateReport } from './pages/CreateReport';
import { AdminOverview } from './pages/AdminOverview';
import { AdminDashboard } from './pages/AdminDashboard';
import { AdminUsers } from './pages/AdminUsers';
import { Profile } from './pages/Profile';
import { NotFound } from './pages/NotFound';

function DashboardLayout({ children, title }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="app-layout">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="main-wrapper">
        <Navbar onToggleSidebar={() => setSidebarOpen(true)} sidebarOpen={sidebarOpen} title={title} />
        {children}
      </div>
    </div>
  );
}

function RootRoute() {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) return null;
  if (!isAuthenticated) return <Landing />;
  if (user?.role === 'admin') return <Navigate to="/admin" replace />;
  return <Navigate to="/dashboard" replace />;
}

function PublicAuthRoute({ children }) {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) return null;
  if (isAuthenticated) {
    if (user?.role === 'admin') return <Navigate to="/admin" replace />;
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

export function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <Routes>
              {/* Public Landing / Authenticated Redirect */}
              <Route path="/" element={<RootRoute />} />

            {/* Public routes */}
            <Route
              path="/login"
              element={
                <PublicAuthRoute>
                  <Login />
                </PublicAuthRoute>
              }
            />
            <Route
              path="/register"
              element={
                <PublicAuthRoute>
                  <Register />
                </PublicAuthRoute>
              }
            />

            {/* Mahasiswa Protected Routes */}
            <Route element={<ProtectedRoute allowedRoles={['mahasiswa']} />}>
              <Route
                path="/dashboard"
                element={
                  <DashboardLayout title="Dashboard Mahasiswa">
                    <StudentDashboard />
                  </DashboardLayout>
                }
              />
              <Route
                path="/reports/create"
                element={
                  <DashboardLayout title="Buat Laporan">
                    <CreateReport />
                  </DashboardLayout>
                }
              />
            </Route>

            {/* Admin Protected Routes */}
            <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
              <Route
                path="/admin"
                element={
                  <DashboardLayout title="Ikhtisar Admin">
                    <AdminOverview />
                  </DashboardLayout>
                }
              />
              <Route
                path="/admin/reports"
                element={
                  <DashboardLayout title="Data Laporan">
                    <AdminDashboard />
                  </DashboardLayout>
                }
              />
              <Route
                path="/admin/users"
                element={
                  <DashboardLayout title="Pengguna">
                    <AdminUsers />
                  </DashboardLayout>
                }
              />
            </Route>

            {/* Shared Profile & Password Route */}
            <Route element={<ProtectedRoute allowedRoles={['mahasiswa', 'admin']} />}>
              <Route
                path="/profile"
                element={
                  <DashboardLayout title="Profil & Keamanan">
                    <Profile />
                  </DashboardLayout>
                }
              />
            </Route>

            {/* Catch-all 404 */}
            <Route
              path="*"
              element={
                <DashboardLayout title="Halaman Tidak Ditemukan">
                  <NotFound />
                </DashboardLayout>
              }
            />
            </Routes>
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
