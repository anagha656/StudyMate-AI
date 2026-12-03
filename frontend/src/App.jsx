import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Layout } from './components/Layout';
import { NAV_ITEMS } from './components/Sidebar';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { ForumPage } from './pages/ForumPage';
import { NotesPage } from './pages/NotesPage';
import { PlannerPage } from './pages/PlannerPage';
import { PredictorPage } from './pages/PredictorPage';
import { RevisionPage } from './pages/RevisionPage';
import { SettingsPage } from './pages/SettingsPage';
import { TutorPage } from './pages/TutorPage';
import { WelcomePage } from './pages/WelcomePage';

function AppShell() {
  const { user, loading } = useAuth();
  const [showWelcome, setShowWelcome] = useState(true);
  const [activeItem, setActiveItem] = useState('overview');

  if (showWelcome) {
    return (
      <WelcomePage
        onGetStarted={() => {
          setActiveItem('overview');
          setShowWelcome(false);
        }}
      />
    );
  }

  if (loading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.75rem',
          color: 'var(--text-heading)',
          backgroundColor: 'var(--bg-main)',
        }}
      >
        <Loader2 size={22} className="spin" />
        <span>Loading your StudyMate AI workspace...</span>
      </div>
    );
  }

  if (!user) {
    return <AuthPage onBackToWelcome={() => setShowWelcome(true)} />;
  }

  const currentNav =
    NAV_ITEMS.find((item) => item.id === activeItem) || NAV_ITEMS[0];

  const renderPage = () => {
    switch (activeItem) {
      case 'tutor':
        return <TutorPage />;
      case 'planner':
        return <PlannerPage />;
      case 'notes':
        return <NotesPage />;
      case 'predictor':
        return <PredictorPage />;
      case 'flashcards':
        return <RevisionPage />;
      case 'forum':
        return <ForumPage />;
      case 'analytics':
        return <AnalyticsPage onNavigate={setActiveItem} />;
      case 'settings':
        return <SettingsPage />;
      case 'overview':
      default:
        return <DashboardPage onNavigate={setActiveItem} />;
    }
  };

  return (
    <Layout
      activeItem={activeItem}
      onSelectItem={setActiveItem}
      pageTitle={currentNav.label}
      onReturnHome={() => setShowWelcome(true)}
    >
      {renderPage()}
    </Layout>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ThemeProvider>
  );
}
