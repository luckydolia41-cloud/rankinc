# Admin backend deployment

The admin panel now uses a Node.js server, MongoDB through Mongoose, and a password protected session. The current Render static site cannot run this API; deploy these files as a **Web Service** and serve the website from that service.

## Render setup

1. In MongoDB Atlas, create a cluster and a **database user** with a strong password. In the Atlas project, open **Network Access** and add the outbound IP ranges shown for your Render Web Service under **Connect → Outbound**. Atlas requires IP/CIDR entries; a Render hostname is not an allowlist entry. Then use the cluster's **Connect** flow to copy the application connection URI.
2. Create a Render **Web Service** from this repository. Set **Root Directory** to `outputs`, **Runtime** to Node, **Build Command** to `npm install`, and **Start Command** to `npm start`.
3. Add these environment variables in Render:

   - `NODE_ENV` = `production`
   - `MONGODB_URI` = the database connection URI
   - `ADMIN_USERNAME` = the admin username you want to use (the included Render template uses `admin`)
   - `ADMIN_PASSWORD` = a unique password of at least 12 characters
   - `SESSION_SECRET` = a random secret with at least 32 characters; Render can generate this value

4. Set the health check path to `/healthz`, then deploy. Open `/admin.html` on the Web Service and sign in with the configured username and password.
5. After checking the new Web Service, point your domain to it. The old static deployment will not save or serve MongoDB-backed changes.

For local development, copy `.env.example` to `.env`, replace the example values, then run `npm install` and `npm start` from this directory. Keep `.env` private and out of source control.

The server hashes the configured password before checking logins, rate-limits sign-in attempts, and stores admin sessions in MongoDB. Product images and size-chart uploads are limited to 8 MB each.
