import { Suspense, lazy } from 'react';
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { LanguageProvider } from "./contexts/LanguageContext";
import Index from "./pages/Index";
import Grade from "./pages/Grade";
import NotFound from "./pages/NotFound";
import LVSPage from "./pages/LVSPage";

const Builder = lazy(() => import('./pages/Builder'));
const Results = lazy(() => import('./pages/Results'));
const RubricDashboard = lazy(() => import('./pages/RubricDashboard'));
const HorizontalGrade = lazy(() => import('./pages/HorizontalGrade'));

const RouteFallback = () => (
  <div className="min-h-screen p-8 space-y-4">
    <Skeleton className="h-10 w-1/3" />
    <Skeleton className="h-64 w-full" />
  </div>
);

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <SpeedInsights />
    <LanguageProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/builder" element={<Builder />} />
              <Route path="/rubric/:rubricId" element={<RubricDashboard />} />
              <Route path="/grade/:rubricId" element={<Grade />} />
              <Route path="/grade/:rubricId/horizontal" element={<HorizontalGrade />} />
              <Route path="/results" element={<Results />} />
              <Route path="/lvs" element={<LVSPage />} />

              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </TooltipProvider>
    </LanguageProvider>
  </QueryClientProvider>
);

export default App;
