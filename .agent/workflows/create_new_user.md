---
description: Create a new user in the Lite CRM system
---

To create a new user, you need to append a user record to the `users.json` database.

1. **Required Information**:
   - **Name**: The username for login.
   - **Role**: One of `admin`, `agent`, `analyst`.

2. **Execute Creation**:
   Run the following command (replace `NEW_USER` and `USER_ROLE` with actual values):

   ```bash
   curl -X PUT http://localhost:3000/api/users/append \
     -H "Content-Type: application/json" \
     -d '{
       "data": [
         {
           "name": "NEW_USER",
           "role": "USER_ROLE",
           "created_at": "'$(date -u +"%Y-%m-%dT%H:%M:%SZ")'"
         }
       ]
     }'
   ```

3. **Verification**:
   You can verify the user was added by checking the dashboard Admin panel or inspecting the data:
   ```bash
   curl http://localhost:3000/api/users
   ```
