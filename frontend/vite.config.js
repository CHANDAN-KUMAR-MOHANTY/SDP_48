import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const services = [
  "contractorservice",
  "equipmentservice",
  "rentalservice",
  "dispatchservice",
  "notificationservice",
  "paymentservice",
];

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: Object.fromEntries(
      services.map((service) => [
        `/${service}`,
        {
          target: "http://localhost:8000",
          changeOrigin: true,
        },
      ]),
    ),
  },
});
