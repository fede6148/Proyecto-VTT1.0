// ── src/components/table/gm-panel/popovers/LightPopover.jsx ─────
import { LightTool } from '../tools/LightTool';

export function LightPopover({ campaignId, onClose }) {
  return (
    <LightTool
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
