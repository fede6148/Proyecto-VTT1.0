// ── src/components/table/gm-panel/popovers/GridPopover.jsx ─────
import { GridTool } from '../tools/GridTool';

export function GridPopover({ campaignId, onClose }) {
  return (
    <GridTool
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
