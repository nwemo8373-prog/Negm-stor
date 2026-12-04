import { HashRouter, Route, Routes } from 'react-router-dom';
import { CinematicIntro } from './components/CinematicIntro';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { InstallAndNotifyBanner } from './components/InstallAndNotifyBanner';
import { ToastContainer } from './components/ToastContainer';
import { StoreProvider, useStore } from './contexts/StoreContext';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AppDetailPage } from './pages/AppDetailPage';
import { BrowsePage } from './pages/BrowsePage';
import { FavoritesPage } from './pages/FavoritesPage';
import { HomePage } from './pages/HomePage';
import {
  AboutPage,
  ContactOrReportPage,
  FaqPage,
  LegalPage,
  NotFoundPage,
} from './pages/StaticPages';
import { TutorialsPage } from './pages/TutorialsPage';

function StoreShell() {
  const { installCelebration, dismissInstallCelebration, isOnline } = useStore();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-[#06070B] dark:text-slate-100">
      <CinematicIntro
        installCelebration={installCelebration}
        onDismissInstallCelebration={dismissInstallCelebration}
      />
      <ToastContainer />
      <Header />
      {!isOnline && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 text-amber-300 text-xs font-semibold text-center py-2 px-4">
          وضع عدم الاتصال — يتم عرض البيانات المخزنة مؤقتاً
        </div>
      )}
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/browse" element={<BrowsePage />} />
          <Route path="/app/:slug" element={<AppDetailPage />} />
          <Route path="/tutorials" element={<TutorialsPage />} />
          <Route path="/tutorials/:slug" element={<TutorialsPage />} />
          <Route path="/favorites" element={<FavoritesPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactOrReportPage mode="contact" />} />
          <Route path="/report" element={<ContactOrReportPage mode="report" />} />
          <Route path="/privacy" element={<LegalPage type="privacy" />} />
          <Route path="/terms" element={<LegalPage type="terms" />} />
          <Route path="/dmca" element={<LegalPage type="dmca" />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <InstallAndNotifyBanner />
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <HashRouter>
          <StoreShell />
        </HashRouter>
      </StoreProvider>
    </ErrorBoundary>
  );
}
