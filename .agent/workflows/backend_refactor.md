---
description: Refactor the monolithic server.js into a modular architecture
---

To refactor the backend `server.js` into a more maintainable structure, follow these steps:

1. **Create Directory Structure**:
   ```bash
   mkdir -p server/routes server/controllers server/models server/utils
   ```

2. **Extract Data Layer (`server/models/db.js`)**:
   - Move all `fs` read/write operations here.
   - Create generic `find`, `save`, `append` methods.

3. **Extract Routes**:
   - Create `server/routes/api.js` for generic CRL methods.
   - Create `server/routes/cub.js` for CUB specific logic.
   - Mount them in `server.js`: `app.use('/api', apiRoutes)`.

4. **Extract Business Logic**:
   - Move logic like "CUB Change Detection" into `server/controllers/cubController.js`.

5. **Update Server Entry Point**:
   - Clean up `server.js` to only handle Express setup, Middleware, and Route mounting.

6. **Verify**:
   - Ensure all endpoints (`/api/leads`, `/api/cub/upload`) return identical responses.
