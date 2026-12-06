import { Navigate, Route, Routes } from "react-router-dom";
import AdminLayout from "./AdminLayout";
import AdminLogin from "./AdminLogin";
import AdminDashboard from "./AdminDashboard";
import AdminLegal from "./AdminLegal";
import AdminMilestones from "./AdminMilestones";
import AdminUmkm from "./AdminUmkm";
import AdminHistory from "./AdminHistory";
import AdminRegistrations from "./AdminRegistrations";

// Dimuat lazy dari App.tsx supaya bundel halaman publik tidak membengkak.
const AdminApp = () => (
  <Routes>
    <Route path="login" element={<AdminLogin />} />
    <Route element={<AdminLayout />}>
      <Route index element={<AdminDashboard />} />
      <Route path="legalitas" element={<AdminLegal />} />
      <Route path="milestone" element={<AdminMilestones />} />
      <Route path="umkm" element={<AdminUmkm />} />
      <Route path="riwayat" element={<AdminHistory />} />
      <Route path="*" element={<Navigate to="/admin" replace />} />
      <Route path="pendaftaran" element={<AdminRegistrations />} />
    </Route>
  </Routes>
);

export default AdminApp;
