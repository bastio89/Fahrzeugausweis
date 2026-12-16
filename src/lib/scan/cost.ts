/** Cost of one extraction in USD, from the token usage and the configured prices (per 1M tokens). */
export function scanCostUsd(
  usage: { inputTokens: number | null; outputTokens: number | null },
  env: NodeJS.ProcessEnv = process.env,
): number | null {
  if (usage.inputTokens === null && usage.outputTokens === null) return null;
  const inPrice = Number(env.AI_PRICE_INPUT_PER_1M ?? 0);
  const outPrice = Number(env.AI_PRICE_OUTPUT_PER_1M ?? 0);
  return ((usage.inputTokens ?? 0) * inPrice + (usage.outputTokens ?? 0) * outPrice) / 1_000_000;
}
