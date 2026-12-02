import { useState, useEffect, useRef } from 'react';
// ── src/components/table/map-manager/MapManagerDropdown.jsx ───

import { MenuView }      from './MenuView';
import { MapListView }   from './MapListView';
import { CreateMapView } from './CreateMapView';
import { PartyTransferView } from './PartyTransferView';
import styles            from '../MapManagerPanel.module.css';

export function MapManagerDropdown({ campaignId, isGM, isOpen, onClose, anchorRef }) {
  const [view,    setView]    = useState('menu'); // 'menu' | 'list' | 'create' | 'party-transfer'
  const dropRef   = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e) => {
      if (
        dropRef.current && !dropRef.current.contains(e.target) &&
        anchorRef?.current && !anchorRef.current.contains(e.target)
      ) onClose();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [isOpen, onClose, anchorRef]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    if (!isOpen) setView('menu');
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className={styles.dropdown} ref={dropRef} role="menu">
      {view === 'menu' && (
        <MenuView
          isGM={isGM}
          campaignId={campaignId}
          onSelectList={() => setView('list')}
          onSelectCreate={() => setView('create')}
          onSelectPartyTransfer={() => setView('party-transfer')}
          onClose={onClose}
        />
      )}
      {view === 'list' && (
        <MapListView
          campaignId={campaignId}
          isGM={isGM}
          onBack={() => setView('menu')}
          onClose={onClose}
        />
      )}
      {view === 'create' && (
        <CreateMapView
          campaignId={campaignId}
          onBack={() => setView('menu')}
          onClose={onClose}
        />
      )}
      {view === 'party-transfer' && (
        <PartyTransferView
          campaignId={campaignId}
          onBack={() => setView('menu')}
          onClose={onClose}
        />
      )}
    </div>
  );
}
