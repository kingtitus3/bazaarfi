import { z } from "zod";
import { ASSET_KINDS, MAX_ASSETS_PER_SIDE, TRADE_STATUSES } from "./constants";

export const solanaAddress = z
  .string()
  .regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/, "Invalid Solana address");

export const assetKindSchema = z.enum(ASSET_KINDS);
export const tradeStatusSchema = z.enum(TRADE_STATUSES);

export const tradeAssetInputSchema = z.object({
  kind: assetKindSchema,
  mint: solanaAddress,
  amount: z.string().regex(/^\d+$/, "Amount must be an integer string"),
  decimals: z.number().int().min(0).max(18),
});

export const tradeSideSchema = z
  .array(tradeAssetInputSchema)
  .min(1)
  .max(MAX_ASSETS_PER_SIDE);

export const exploreQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(60).default(24),
  status: tradeStatusSchema.optional(),
  assetKind: assetKindSchema.optional(),
  collection: solanaAddress.optional(),
  token: solanaAddress.optional(),
  verifiedOnly: z.coerce.boolean().default(false),
  maker: solanaAddress.optional(),
  q: z.string().max(120).optional(),
  sort: z
    .enum(["newest", "oldest", "ending_soon", "value_desc", "value_asc", "reputation"])
    .default("newest"),
});

export const searchQuerySchema = z.object({
  q: z.string().min(1).max(120),
  limit: z.coerce.number().int().min(1).max(20).default(8),
});

export const favoriteBodySchema = z.object({
  wallet: solanaAddress,
  tradeAddress: solanaAddress,
});

export const notificationsQuerySchema = z.object({
  wallet: solanaAddress,
  unreadOnly: z.coerce.boolean().default(false),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

export type ExploreQuery = z.infer<typeof exploreQuerySchema>;
export type TradeAssetInput = z.infer<typeof tradeAssetInputSchema>;
