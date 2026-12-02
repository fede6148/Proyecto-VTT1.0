// ── src/components/table/gm-panel/tools/AppearanceTool.jsx ────
import ThemeSelector from '@/components/ui/ThemeSelector';

export function AppearanceTool({ isGM }) {
  return <ThemeSelector showMood={isGM} />;
}
