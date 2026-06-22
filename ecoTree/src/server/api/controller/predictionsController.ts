import { Request, Response } from "express";
import PredictionService from "../service/predictionService";

const predictionService = new PredictionService();

export default class PredictionController {
  public async predictionLatest(req: Request, res: Response) {
    try {
      const prediction = await predictionService.latest();
      return res.status(200).json(prediction);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Error in search latest!";
      return res.status(500).json({
        status: "error",
        timestamp: new Date().toISOString(),
        message,
      });
    }
  }

  public async nodePredictionLatest(req: Request, res: Response) {
    try {
      const nodeId = req.params.nodeId as string;
      const prediction = await predictionService.nodeLatest(nodeId);
      return res.status(200).json(prediction);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Error in node prediction";
      return res.status(500).json({
        status: "error",
        timestamp: new Date().toISOString(),
        message,
      });
    }
  }


}
