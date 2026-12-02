import { StrictMode }    from 'react';
import { createRoot }    from 'react-dom/client';

// Global styles
import './styles/variables.css';
import './styles/globals.css';

// Theme styles
import './styles/themes/theme-obsidian-gold.css';
import './styles/themes/theme-purple-gold.css';
import './styles/themes/theme-light-arcane.css';

// Scene mood styles
import './styles/moods.css';

// UI components
import './styles/components.css';

// VTT components
import './styles/vtt-popover.css';

// Hooks and stores
import { initTheme }    from './hooks/useTheme';
import { initMood }     from './hooks/useSceneMood';
import { useAuthStore } from './store/auth.store';
import App              from './App';

initTheme();
initMood();

useAuthStore.getState().loadMe().finally(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
});
