// ── src/components/table/gm-panel/popovers/RegionPopover.jsx ─────
import { RegionTool } from '../tools/RegionTool';

export function RegionPopover({ campaignId, onClose }) {
  return (
    <RegionTool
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
