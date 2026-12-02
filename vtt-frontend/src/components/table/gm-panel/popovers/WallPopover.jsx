// ── src/components/table/gm-panel/popovers/WallPopover.jsx ─────
import { WallTool } from '../tools/WallTool';

export function WallPopover({ campaignId, onClose }) {
  return (
    <WallTool
      campaignId={campaignId}
      onClose={onClose}
      style={{
        position: 'relative',
        left: 0,
        top: 0,
        width: '100%',
        maxWidth: 420,
      }}
    />
  );
}
