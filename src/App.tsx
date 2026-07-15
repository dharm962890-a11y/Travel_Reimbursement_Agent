import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from './store/authStore';
import Sidebar from './components/Sidebar';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Claims from './pages/Claims';
import UploadClaim from './pages/UploadClaim';
import PolicyViewer from './pages/PolicyViewer';
import AIAgentExecution from './pages/AIAgentExecution';
import Settings from './pages/Settings';
import About from './pages/About';

// Create TanStack Query Client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1
    }
  }
});

// Protected Route Guard
function ProtectedLayout() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="min-h-screen bg-[#0b0c16] text-white flex">
      {/* Sidebar Navigation */}
      <Sidebar />
      
      {/* Main Content Area */}
      <div className="flex-1 min-h-screen overflow-y-auto">
        <header className="h-16 border-b border-white/5 bg-[#0b0c16]/80 backdrop-blur-md sticky top-0 z-30 flex items-center justify-end px-8 gap-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-400">
            <div className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
            <span>AI Compliance Node Online</span>
          </div>
        </header>
        
        <main className="pb-16">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {/* Public Authentication Route */}
          <Route path="/login" element={<Login />} />
          
          {/* Authenticated Dashboard Routes */}
          <Route element={<ProtectedLayout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/claims" element={<Claims />} />
            <Route path="/upload" element={<UploadClaim />} />
            <Route path="/policies" element={<PolicyViewer />} />
            <Route path="/agent-execution/:claimId" element={<AIAgentExecution />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/about" element={<About />} />
          </Route>
          
          {/* Fallback Catch-All */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
