# VTT cleanup patch — map-aware fog + token ownership by map

Replace these files in your projects:

Backend:
- vtt-backend/src/services/fog.service.js
- vtt-backend/src/sockets/map.socket.js
- vtt-backend/src/sockets/token.socket.js

Frontend:
- vtt-frontend/src/store/map.store.js
- vtt-frontend/src/socket/emitters.js
- vtt-frontend/src/pages/TablePage.jsx

Main fixes:
- Fog is now map-aware: campaignId + mapId.
- map:sync now returns only active map tokens, not every campaign token.
- token movement recalculates fog only for the token's map.
- token:transfer and party:transfer were added for scene/waiting-room movement.
- Frontend ignores fog/token/wall/opening events that belong to another map.

Important next step:
- Add UI buttons that call emitPartyTransfer(campaignId, targetMapId, spawnCol, spawnRow).
- Create or mark a "Sala de espera" map and use its _id as targetMapId.
- Later: add Map.lights schema + backend handlers for light:add/light:update/light:delete.
