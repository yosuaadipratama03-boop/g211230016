
import { ProposalSimulator } from "./components/ProposalSimulator.tsx";
import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";

import Index from "./pages/Index.tsx";
import NotFound from "./pages/NotFound.tsx";
import Dashboard from "./pages/Dashboard.tsx";
import Explore from "./pages/Explore.tsx";
import ProjectDetail from "./pages/ProjectDetail.tsx";
import Transactions from "./pages/Transactions.tsx";
import Portfolio from "./pages/Portfolio.tsx";
import Escrow from "./pages/Escrow.tsx";
import RfidIdentification from "./pages/RfidIdentification.tsx";
import Register from "./pages/Register.tsx";
import { WagmiProvider } from "wagmi";
import { wagmiConfig } from "@/lib/wagmi";

// Admin Dashboard dimuat hanya ketika halaman admin dibuka.
const AdminApp = lazy(() => import("./pages/admin/AdminApp.tsx"));

const queryClient = new QueryClient();

const App = () => (
  <WagmiProvider config={wagmiConfig}>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />

        <BrowserRouter>
          <Routes>
            {/* Halaman awal EduChain: Identifikasi UMKM RFID */}
<Route path="/" element={<RfidIdentification />} />

{/* Halaman Home tetap tersedia */}
<Route path="/home" element={<Index />} />

           {/* Pendaftaran UMKM Baru */}
<Route path="/register" element={<Register />} />

{/* Identifikasi UMKM dengan RFID */}
<Route path="/rfid" element={<RfidIdentification />} />

            {/* Halaman aplikasi */}
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/proposal" element={<ProposalSimulator />} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/projects/:id" element={<ProjectDetail />} />
            <Route path="/transactions" element={<Transactions />} />
            <Route path="/portfolio" element={<Portfolio />} />
            <Route path="/escrow" element={<Escrow />} />

            {/* Admin Dashboard */}
            <Route
              path="/admin/*"
              element={
                <Suspense
                  fallback={
                    <div className="p-10 text-muted-foreground">
                      Memuat halaman admin...
                    </div>
                  }
                >
                  <AdminApp />
                </Suspense>
              }
            />

            {/* Rute tidak ditemukan */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </WagmiProvider>
);

export default App;
