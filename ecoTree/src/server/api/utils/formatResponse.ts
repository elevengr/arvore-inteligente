export default function formatResponse(payload: unknown) {
  return {
    status: "success",
    timestamp: new Date().toISOString(),
    data: payload,
  };
}
