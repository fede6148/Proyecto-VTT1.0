// ── src/App.jsx ───────────────────────────────────────────────

import { RouterProvider } from 'react-router-dom';
import { router } from './router';

import { useAuthStore } from '@/store/auth.store';
import LoadingScreen from '@/components/common/LoadingScreen';

// componente principal de la aplicación, 
// maneja la lógica de autenticación y 
// el enrutamiento
export default function App() {
  const isLoading = useAuthStore(
    (s) => s.isLoading
  );

  if (isLoading) {
    return <LoadingScreen />;
  }

  return <RouterProvider router={router} />;
}