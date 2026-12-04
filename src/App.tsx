import { useEffect, useState } from 'react';
import { VotingPage } from './components/VotingPage';
import { AdminPage } from './components/AdminPage';

function isAdminRoute(): boolean {
  return window.location.pathname.startsWith('/admin') || window.location.hash === '#admin';
}

export function App() {
  const [adminView, setAdminView] = useState(isAdminRoute);

  useEffect(() => {
    const onRouteChange = () => setAdminView(isAdminRoute());
    window.addEventListener('popstate', onRouteChange);
    window.addEventListener('hashchange', onRouteChange);
    return () => {
      window.removeEventListener('popstate', onRouteChange);
      window.removeEventListener('hashchange', onRouteChange);
    };
  }, []);

  function navigateToAdmin() {
    window.location.hash = 'admin';
    setAdminView(true);
  }

  function navigateToVoting() {
    window.location.hash = '';
    setAdminView(false);
  }

  if (adminView) {
    return <AdminPage onBack={navigateToVoting} />;
  }

  return <VotingPage onOpenAdmin={navigateToAdmin} />;
}

export default App;
