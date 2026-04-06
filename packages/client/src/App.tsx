import { Routes, Route, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import { AppLayout } from './components/layout/AppLayout';
import { LoginPage } from './components/modules/dashboard/LoginPage';
import { DashboardPage } from './components/modules/dashboard/DashboardPage';
import { OrdersPage } from './components/modules/orders/OrdersPage';
import { AIAssistantPage } from './components/modules/dashboard/AIAssistantPage';
import { useAuthStore } from './stores/auth-store';

function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{title}</h1>
      <div className="bg-white rounded-xl border p-8 text-center text-gray-500">
        Module ready for implementation. Use JSON-RPC 2.0 methods to connect.
      </div>
    </div>
  );
}

function ProtectedRoutes() {
  const { isAuthenticated, loadUser } = useAuthStore();

  useEffect(() => {
    if (isAuthenticated) loadUser();
  }, []);

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  return (
    <AppLayout>
      <Routes>
        <Route index element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </AppLayout>
  );
}

export function App() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return (
    <Routes>
      <Route path="/login" element={isAuthenticated ? <Navigate to="/dashboard" /> : <LoginPage />} />

      <Route element={<ProtectedRoutes />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="/invoices" element={<PlaceholderPage title="Invoices" />} />
        <Route path="/payments" element={<PlaceholderPage title="Payments" />} />
        <Route path="/adjustments" element={<PlaceholderPage title="Adjustments" />} />
        <Route path="/establishments" element={<PlaceholderPage title="Establishments" />} />
        <Route path="/consortium" element={<PlaceholderPage title="Consortium" />} />
        <Route path="/delivery-zones" element={<PlaceholderPage title="Delivery Zones" />} />
        <Route path="/business-kind" element={<PlaceholderPage title="Business Kind" />} />
        <Route path="/users" element={<PlaceholderPage title="Users" />} />
        <Route path="/user-groups" element={<PlaceholderPage title="User Groups" />} />
        <Route path="/reports" element={<PlaceholderPage title="Reports" />} />
        <Route path="/ai-assistant" element={<AIAssistantPage />} />
        <Route path="/management" element={<PlaceholderPage title="Management" />} />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
