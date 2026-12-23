import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import DoctorsPage from './pages/DoctorsPage';
import DoctorDetailPage from './pages/DoctorDetailPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import MyAppointmentsPage from './pages/MyAppointmentsPage';
import MedicalHistoryPage from './pages/MedicalHistoryPage';
import DoctorSchedulePage from './pages/DoctorSchedulePage';
import DoctorAvailabilityPage from './pages/DoctorAvailabilityPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import WalkInDeskPage from './pages/WalkInDeskPage';
import AdminManagePage from './pages/AdminManagePage';

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<DoctorsPage />} />
        <Route path="/doctors/:id" element={<DoctorDetailPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route
          path="/my-appointments"
          element={
            <ProtectedRoute roles={['patient']}>
              <MyAppointmentsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/medical-history"
          element={
            <ProtectedRoute roles={['patient']}>
              <MedicalHistoryPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/doctor/schedule"
          element={
            <ProtectedRoute roles={['doctor']}>
              <DoctorSchedulePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/doctor/availability"
          element={
            <ProtectedRoute roles={['doctor']}>
              <DoctorAvailabilityPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute roles={['admin', 'receptionist']}>
              <AdminDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/walk-in"
          element={
            <ProtectedRoute roles={['admin', 'receptionist']}>
              <WalkInDeskPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/manage"
          element={
            <ProtectedRoute roles={['admin', 'receptionist']}>
              <AdminManagePage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

