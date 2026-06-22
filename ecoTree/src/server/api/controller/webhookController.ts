import { Request, Response } from "express";
import { WildfireAlert, AffectedNode } from "../typesAndInterfaces";
import { maxPairwiseDistanceKm } from "../utils/WildfireDetector";

const MAX_NODE_DISTANCE_KM = 15;

let lastWebhookAlert: WildfireAlert | null = null;

function isAuthorized(req: Request): boolean {
  const password = process.env.ADMIN_PASSWORD || process.env.NEXT_PUBLIC_ADMIN_PASSWORD;
  if (!password) return true;
  const token = req.headers?.["x-admin-password"] || req.body?.adminPassword;
  return token === password;
}

export function getLastWebhookAlert() {
  return lastWebhookAlert;
}

export function clearWebhookAlert() {
  lastWebhookAlert = null;
}

export class WebhookController {
  public async wildfireWebhook(req: Request, res: Response) {
    try {
      if (!isAuthorized(req)) {
        return res.status(401).json({ status: "error", message: "Não autorizado" });
      }

      const { nivel, nos_afetados, recomendacoes, direcao_estimada } = req.body;

      if (!nivel || !nos_afetados) {
        return res.status(400).json({ status: "error", message: "Campos obrigatórios: nivel, nos_afetados" });
      }

      const maxDist = maxPairwiseDistanceKm(nos_afetados);
      const isGeoCoherent = maxDist <= MAX_NODE_DISTANCE_KM;

      let nivelAjustado = nivel;

      if (!isGeoCoherent) {
        if (nivelAjustado === "EMERGENCIA") {
          nivelAjustado = "ALERTA_CONFIRMADO";
        }
        console.warn(
          `[Webhook] Nós muito distantes (${maxDist.toFixed(1)} km) — nivel rebaixado para ${nivelAjustado}`
        );
      }

      lastWebhookAlert = {
        nivel: nivelAjustado,
        nos_afetados,
        recomendacoes: recomendacoes || [],
        direcao_estimada: direcao_estimada ?? null,
        aproximacaoRaioKm: 0,
        timestamp: new Date().toISOString(),
        foco_inpe: [],
        origem: "webhook",
      } as WildfireAlert & { origem: string };

      console.log(`[Webhook] Alerta recebido: ${nivelAjustado} — ${nos_afetados.map((n: AffectedNode) => n.nome).join(", ")}`);

      return res.status(200).json({ status: "success", message: "Alerta registrado via webhook" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erro no webhook";
      return res.status(500).json({ status: "error", message });
    }
  }

  public clearAlert(req: Request, res: Response) {
    if (!isAuthorized(req)) {
      return res.status(401).json({ status: "error", message: "Não autorizado" });
    }
    clearWebhookAlert();
    console.log("[Webhook] Alerta limpo manualmente");
    return res.status(200).json({ status: "success", message: "Alerta removido" });
  }
}
