import express, { Router } from "express";
import { SensorsController } from "../controller/sensorsController";
import PredictionController from "../controller/predictionsController";
import { WebhookController } from "../controller/webhookController";

const router: Router = express.Router();

const { sensorHistory, sensorLatest, wildfire, listNodes, nodeLatest, nodeHistory, predictionError } = new SensorsController();
const { predictionLatest, nodePredictionLatest } = new PredictionController();
const { wildfireWebhook, clearAlert } = new WebhookController();

router.get("/sensors/nodes", listNodes);
router.get("/sensors/node/:nodeId/latest", nodeLatest);
router.get("/sensors/node/:nodeId/history", nodeHistory);
router.get("/prediction/node/:nodeId/latest", nodePredictionLatest);
router.get("/prediction/latest", predictionLatest);
router.get("/sensors/history", sensorHistory);
router.get("/sensors/latest", sensorLatest);
router.get("/sensors/wildfire", wildfire);
router.get("/sensors/prediction-error", predictionError);

router.post("/webhook/wildfire", wildfireWebhook);
router.post("/webhook/clear", clearAlert);

export default router;
