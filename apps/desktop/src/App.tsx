import { useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import MainLayout from './layouts/MainLayout'
import Dashboard from './pages/Dashboard'
import Assistant from './pages/Assistant'
import Learning from './pages/Learning'
import Development from './pages/Development'
import AIProviders from './pages/AIProviders'
import {UserProvider} from './context/UserContext.tsx'
import Settings from './pages/Settings'
import NotFound from './pages/NotFound'
import ErrorBoundary from './components/errors/ErrorBoundary'
import SystemMonitor from './pages/SystemMonitor'
import Memory from './pages/Memory'
import Projects from './pages/Projects'
import ProjectDetails from './pages/ProjectDetails'
import { aiProviderService } from './services/aiProviderService';
import './App.css'

function App() {
  useEffect(() => {
    void aiProviderService.initializePreferredProvider().catch((error) => {
      console.error("Preferred AI provider initialization failed:", error);
    });
  }, []);

  return (
    <BrowserRouter>
      <UserProvider>
        <ErrorBoundary>
          <Routes>
            <Route path="/" element={<MainLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="assistant" element={<Assistant />} />
              <Route path="learning" element={<Learning />} />
              <Route path="development" element={<Development />} />
              <Route path="projects" element={<Projects />} />
              <Route path="projects/:projectId" element={<ProjectDetails />} />
              <Route path="providers" element={<AIProviders />} />
              <Route path="memory" element={<Memory />} />
              <Route path="system-monitor" element={<SystemMonitor />} />
              <Route path="settings" element={<Settings />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </ErrorBoundary>
      </UserProvider>
    </BrowserRouter>
  );
}

export default App