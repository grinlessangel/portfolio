import React, { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AdminAuthModal } from './components/AdminAuthModal';
import { CustomCursor } from './components/CustomCursor';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicLayout } from './components/PublicLayout';
import { AdminDashboardModal } from './components/cms/AdminDashboardModal';
import { SiteProvider } from './context/SiteContext';
import { AboutPage } from './pages/AboutPage';
import { ArtArchivePage } from './pages/ArtArchivePage';
import { ContactPage } from './pages/ContactPage';
import { CustomPageView } from './pages/CustomPageView';
import { ExperiencePage } from './pages/ExperiencePage';
import { HomePage } from './pages/HomePage';
import { MusicPage } from './pages/MusicPage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { SocialFeedPage } from './pages/SocialFeedPage';
import { WorkPage } from './pages/WorkPage';

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <SiteProvider>
          <ScrollToTop />
          <CustomCursor />
          <PublicLayout>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/work" element={<WorkPage />} />
              <Route path="/work/:slug" element={<ProjectDetailPage />} />
              <Route path="/experience" element={<ExperiencePage />} />
              <Route path="/art" element={<ArtArchivePage />} />
              <Route path="/music" element={<MusicPage />} />
              <Route path="/social" element={<SocialFeedPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/page/:slug" element={<CustomPageView />} />
              <Route path="*" element={<HomePage />} />
            </Routes>
          </PublicLayout>
          <AdminAuthModal />
          <AdminDashboardModal />
        </SiteProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
