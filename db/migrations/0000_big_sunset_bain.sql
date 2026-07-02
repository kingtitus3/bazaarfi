CREATE TYPE "public"."activity_kind" AS ENUM('trade_created', 'trade_activated', 'trade_accepted', 'trade_cancelled', 'trade_expired', 'counter_offer');--> statement-breakpoint
CREATE TYPE "public"."asset_kind" AS ENUM('sol', 'spl', 'nft', 'cnft');--> statement-breakpoint
CREATE TYPE "public"."notification_kind" AS ENUM('trade_accepted', 'trade_expired', 'counter_offer', 'offer_cancelled', 'tx_confirmed', 'tx_failed');--> statement-breakpoint
CREATE TYPE "public"."trade_side" AS ENUM('give', 'receive');--> statement-breakpoint
CREATE TYPE "public"."trade_status" AS ENUM('initialized', 'active', 'completed', 'cancelled', 'expired');--> statement-breakpoint
CREATE TABLE "activities" (
	"id" serial PRIMARY KEY NOT NULL,
	"kind" "activity_kind" NOT NULL,
	"trade_address" text NOT NULL,
	"actor" text NOT NULL,
	"counterparty" text,
	"value_usd" double precision,
	"signature" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "collections" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"image" text,
	"verified" boolean DEFAULT false NOT NULL,
	"floor_price_usd" double precision,
	"volume_usd" double precision DEFAULT 0 NOT NULL,
	"trade_count" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "favorites" (
	"wallet" text NOT NULL,
	"trade_address" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "favorites_wallet_trade_address_pk" PRIMARY KEY("wallet","trade_address")
);
--> statement-breakpoint
CREATE TABLE "indexer_cursors" (
	"id" text PRIMARY KEY NOT NULL,
	"last_signature" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"wallet" text NOT NULL,
	"kind" "notification_kind" NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"trade_address" text,
	"read" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "protocol_stats" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"tvl_usd" double precision DEFAULT 0 NOT NULL,
	"volume_24h_usd" double precision DEFAULT 0 NOT NULL,
	"completed_trades" integer DEFAULT 0 NOT NULL,
	"active_trades" integer DEFAULT 0 NOT NULL,
	"unique_wallets" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tokens" (
	"mint" text PRIMARY KEY NOT NULL,
	"symbol" text,
	"name" text,
	"decimals" integer DEFAULT 0 NOT NULL,
	"logo" text,
	"price_usd" double precision,
	"price_updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "trade_assets" (
	"id" serial PRIMARY KEY NOT NULL,
	"trade_address" text NOT NULL,
	"side" "trade_side" NOT NULL,
	"kind" "asset_kind" NOT NULL,
	"mint" text NOT NULL,
	"amount" text NOT NULL,
	"decimals" integer DEFAULT 0 NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"symbol" text,
	"image" text,
	"collection" text,
	"collection_name" text,
	"verified" boolean DEFAULT false NOT NULL,
	"value_usd" double precision
);
--> statement-breakpoint
CREATE TABLE "trades" (
	"address" text PRIMARY KEY NOT NULL,
	"maker" text NOT NULL,
	"taker" text,
	"allowed_taker" text,
	"counter_to" text,
	"seed" bigint NOT NULL,
	"status" "trade_status" DEFAULT 'initialized' NOT NULL,
	"give_value_usd" double precision,
	"receive_value_usd" double precision,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"activated_at" timestamp with time zone,
	"settled_at" timestamp with time zone,
	"create_signature" text,
	"settle_signature" text,
	"maker_trust_score" double precision DEFAULT 0 NOT NULL,
	"last_slot" bigint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wallets" (
	"address" text PRIMARY KEY NOT NULL,
	"first_seen_at" timestamp with time zone,
	"completed_trades" integer DEFAULT 0 NOT NULL,
	"volume_usd" double precision DEFAULT 0 NOT NULL,
	"trust_score" double precision DEFAULT 0 NOT NULL,
	"badges" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "trade_assets" ADD CONSTRAINT "trade_assets_trade_address_trades_address_fk" FOREIGN KEY ("trade_address") REFERENCES "public"."trades"("address") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activities_created_idx" ON "activities" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "activities_trade_idx" ON "activities" USING btree ("trade_address");--> statement-breakpoint
CREATE INDEX "activities_actor_idx" ON "activities" USING btree ("actor");--> statement-breakpoint
CREATE UNIQUE INDEX "activities_dedupe_idx" ON "activities" USING btree ("kind","trade_address","signature");--> statement-breakpoint
CREATE INDEX "collections_volume_idx" ON "collections" USING btree ("volume_usd");--> statement-breakpoint
CREATE INDEX "notifications_wallet_idx" ON "notifications" USING btree ("wallet","read","created_at");--> statement-breakpoint
CREATE INDEX "trade_assets_trade_idx" ON "trade_assets" USING btree ("trade_address");--> statement-breakpoint
CREATE INDEX "trade_assets_mint_idx" ON "trade_assets" USING btree ("mint");--> statement-breakpoint
CREATE INDEX "trade_assets_collection_idx" ON "trade_assets" USING btree ("collection");--> statement-breakpoint
CREATE INDEX "trade_assets_kind_idx" ON "trade_assets" USING btree ("kind");--> statement-breakpoint
CREATE INDEX "trades_status_created_idx" ON "trades" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "trades_maker_idx" ON "trades" USING btree ("maker");--> statement-breakpoint
CREATE INDEX "trades_expires_idx" ON "trades" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "trades_value_idx" ON "trades" USING btree ("give_value_usd");--> statement-breakpoint
CREATE INDEX "trades_counter_to_idx" ON "trades" USING btree ("counter_to");--> statement-breakpoint
CREATE INDEX "wallets_trust_idx" ON "wallets" USING btree ("trust_score");