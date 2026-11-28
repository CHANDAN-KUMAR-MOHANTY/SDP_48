# BuildAsset frontend

The BuildAsset operations dashboard is a React/Vite frontend for the Spring
microservices in this repository. It uses the API gateway and includes account
registration/sign-in, equipment catalog management, rental booking, dispatch
tracking and status updates, payments/receipts, and contractor notifications.

## Run locally

Start PostgreSQL and the backend services, including Eureka (`9000`) and the API
gateway (`8000`), using the startup sequence in the repository README. Then run:

```powershell
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). The Vite
development server proxies each backend service path to `http://localhost:8000`,
so browser requests use the gateway without requiring backend CORS changes.

Build the static production bundle with `npm run build`; preview it locally with
`npm run preview`. The proxy is for development only; production hosting should
route the six service prefixes to the gateway.

## Backend services used

The frontend calls `contractorservice`, `equipmentservice`, `rentalservice`,
`dispatchservice`, `paymentservice`, and `notificationservice` through the
gateway. Sign-in tokens are kept in browser local storage and sent as Bearer
tokens where the backend requires authentication.
