import { useEffect, useState } from 'react';
import { VotingPage } from './components/VotingPage';
import { AdminPage } from './components/AdminPage';

function isAdminRoute(): boolean {
  return window.location.pathname.startsWith('/admin') || window.location.hash === '#admin';
}

export function App() {
  const [adminView, setAdminView] = useState(isAdminRoute);

  useEffect(() => {
    const onPopState = () => setAdminView(isAdminRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  function navigateToAdmin() {
    window.history.pushState({}, '', '/admin');
    setAdminView(true);
  }

  function navigateToVoting() {
    window.history.pushState({}, '', '/');
    setAdminView(false);
  }

  if (adminView) {
    return <AdminPage onBack={navigateToVoting} />;
  }

  return <VotingPage onOpenAdmin={navigateToAdmin} />;
}

export default App;
