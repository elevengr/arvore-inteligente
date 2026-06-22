import express, { Express } from "express";
import router from "./routes/router";
import cors from "cors";

const app: Express = express();

app.use(express.json())
app.use(cors({
  origin: [
    'http://localhost:3000',
    'https://dashboard-one-sand-000n1pp79u.vercel.app',
  ],
  methods: ['GET', 'POST'],
}))

app.use("/api", router);

export default app;
