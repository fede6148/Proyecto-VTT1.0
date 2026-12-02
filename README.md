# VTT 1.0 — Tablero virtual de rol

## Qué es

Primera versión de una plataforma de rol de mesa virtual (VTT) para jugar D&D 5e en línea: campañas, mapas con grilla, tokens, paredes, luces, niebla de guerra, iniciativa, dados y chat en tiempo real.

**Stack**

- **Backend** (`vtt-backend/`): Node.js, Express, MongoDB con Mongoose, Socket.IO, JWT (jsonwebtoken + bcryptjs), Zod para validación, Helmet, express-rate-limit, Multer para subir archivos, Winston para logs y soporte opcional de S3 (AWS SDK). Tests con Jest.
- **Frontend** (`vtt-frontend/`): React, Vite, Zustand, React Router, Axios y Socket.IO client.

**Estado:** archivado, con trabajo en curso al momento de abandonarlo. Puede no arrancar o tener funcionalidades a medio hacer. Continuó en VTT 2.0 y VTT 3.0 (repos privados).

## Cómo correrlo

Necesitás Node.js y una base MongoDB (local o en un contenedor).

**Backend**

```bash
cd vtt-backend
npm install
cp .env.example .env   # completá MONGO_URI y los secretos JWT (mínimo 32 caracteres cada uno)
npm run dev            # o npm start
```

**Frontend**

```bash
cd vtt-frontend
npm install
cp .env.example .env   # opcional: ajustá VITE_API_URL y VITE_WS_URL
npm run dev
```

El backend escucha por defecto en `http://localhost:3000` y el frontend en `http://localhost:5173`.

## Capturas

Iniciativa con encuentro en curso:

![Panel de iniciativa](docs/capturas/Captura%20de%20pantalla%202026-06-17%20212249.png)

Editor de paredes y luces:

![Editor de paredes y luces](docs/capturas/Captura%20de%20pantalla%202026-06-17%20211728.png)

Regla en cono:

![Regla en cono](docs/capturas/Captura%20de%20pantalla%202026-06-17%20212453.png)

Más capturas en [`docs/capturas/`](docs/capturas/). Los nombres de otras personas están tapados con un bloque liso.

## Bocetos

En [`docs/bocetos/`](docs/bocetos/) hay maquetas y diagramas de diseño previos: ideas de interfaz, paneles de luz y la estructura de carpetas que tenía pensada. No son capturas de la app.

## Lección aprendida: secretos expuestos

En el repo original subí por error el archivo `.env`, que tenía credenciales reales.

Mi primer intento fue sacar los `.env` con un commit nuevo y agregarlos al `.gitignore`. No alcanzó: el `.gitignore` solo evita que se suban archivos nuevos, pero Git sigue rastreando los que ya estaban subidos. Y aunque los borres en un commit nuevo, siguen en todo el historial: cualquiera que clone el repo puede volver a un commit viejo y leerlos.

Lo resolví así:

1. Cambié todas las credenciales que quedaron expuestas, así las viejas ya no sirven para nada.
2. Armé este repo nuevo, con el historial limpio desde cero.
3. Moví los secretos a variables de entorno y dejé un `.env.example` con los nombres de las variables y valores de ejemplo.
4. Configuré el `.gitignore` antes del primer commit.

Desde entonces, el `.gitignore` va antes del primer commit. Si un archivo que no tenía que subirse ya está rastreado, lo saco del índice con `git rm --cached <archivo>` (queda en el disco pero Git deja de seguirlo) y, si tenía secretos, los cambio igual.
