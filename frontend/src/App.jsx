import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import DataCollectionPage from './pages/DataCollectionPage';
import DatasetManagementPage from './pages/DatasetManagementPage';
import HdfsStoragePage from './pages/HdfsStoragePage';
import MapReducePage from './pages/MapReducePage';
import SentimentEnginePage from './pages/SentimentEnginePage';
import AnalyticsPage from './pages/AnalyticsPage';
import ResultsReportsPage from './pages/ResultsReportsPage';
import ProcessingHistoryPage from './pages/ProcessingHistoryPage';
import UserProfilePage from './pages/UserProfilePage';
import AdminPanelPage from './pages/AdminPanelPage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
          <Route path="/collect" element={<ProtectedRoute><DataCollectionPage /></ProtectedRoute>} />
          <Route path="/datasets" element={<ProtectedRoute><DatasetManagementPage /></ProtectedRoute>} />
          <Route path="/hdfs" element={<ProtectedRoute><HdfsStoragePage /></ProtectedRoute>} />
          <Route path="/mapreduce" element={<ProtectedRoute><MapReducePage /></ProtectedRoute>} />
          <Route path="/sentiment" element={<ProtectedRoute><SentimentEnginePage /></ProtectedRoute>} />
          <Route path="/analytics" element={<ProtectedRoute><AnalyticsPage /></ProtectedRoute>} />
          <Route path="/reports" element={<ProtectedRoute><ResultsReportsPage /></ProtectedRoute>} />
          <Route path="/history" element={<ProtectedRoute><ProcessingHistoryPage /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><UserProfilePage /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
          <Route
            path="/admin"
            element={
              <ProtectedRoute requireAdmin>
                <AdminPanelPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
