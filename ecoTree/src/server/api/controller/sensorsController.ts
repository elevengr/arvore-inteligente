import { Request, Response } from "express";
import SensorsService from "../service/sensorsService";
import ErrorService from "../service/errorService";
import { getLastWebhookAlert } from "./webhookController";

const sensorsService = new SensorsService();
const errorService = new ErrorService();

export class SensorsController {
  public async predictionError(req: Request, res: Response) {
    try {
      const lastHours = parseInt(req.query.hours as string) || 24;
      const result = await errorService.getErrorData(lastHours);
      return res.status(200).json({ status: "success", ...result });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Error fetching prediction error";
      return res.status(500).json({ status: "error", message });
    }
  }

  public async sensorHistory(req: Request, res: Response) {
    try {
      const data = await sensorsService.history();
      return res.status(200).json(data);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Error fetching sensor history";
      return res.status(500).json({
        status: "error",
        timestamp: new Date().toISOString(),
        message,
      });
    }
  }

  public async sensorLatest(req: Request, res: Response) {
    try {
      const data = await sensorsService.latest();
      return res.status(200).json(data);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Error in search latest!";
      return res.status(500).json({
        status: "error",
        timestamp: new Date().toISOString(),
        message,
      });
    }
  }

  public listNodes(_req: Request, res: Response) {
    try {
      const nodes = sensorsService.listNodes();
      return res.status(200).json({ status: "success", data: nodes });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Error listing nodes";
      return res.status(500).json({ status: "error", message });
    }
  }

  public async nodeLatest(req: Request, res: Response) {
    try {
      const nodeId = req.params.nodeId as string;
      const data = await sensorsService.nodeLatest(nodeId);
      return res.status(200).json(data);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Error fetching node latest";
      return res.status(500).json({
        status: "error",
        timestamp: new Date().toISOString(),
        message,
      });
    }
  }

  public async nodeHistory(req: Request, res: Response) {
    try {
      const nodeId = req.params.nodeId as string;
      const data = await sensorsService.nodeHistory(nodeId);
      return res.status(200).json(data);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Error fetching node history";
      return res.status(500).json({
        status: "error",
        timestamp: new Date().toISOString(),
        message,
      });
    }
  }

  public async wildfire(req: Request, res: Response) {
    try {
      let alerta = await sensorsService.checkWildfire();

      if (!alerta) {
        const webhookAlert = getLastWebhookAlert();
        if (webhookAlert) {
          const elapsed = Date.now() - new Date(webhookAlert.timestamp).getTime();
          if (elapsed < 5 * 60 * 1000) {
            alerta = webhookAlert;
          }
        }
      }

      if (!alerta) {
        return res.status(200).json({ status: "ok", alerta: null });
      }

      return res.status(200).json({ status: "alerta", alerta });
    } catch {
      const webhookAlert = getLastWebhookAlert();
      if (webhookAlert) {
        const elapsed = Date.now() - new Date(webhookAlert.timestamp).getTime();
        if (elapsed < 5 * 60 * 1000) {
          return res.status(200).json({ status: "alerta", alerta: webhookAlert });
        }
      }
      return res.status(200).json({ status: "ok", alerta: null });
    }
  }
}
