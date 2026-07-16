CREATE TYPE "public"."consent" AS ENUM('ok', 'restricted', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."deliverable" AS ENUM('b_roll', 'hero', 'mapping', 'social', 'other');--> statement-breakpoint
CREATE TYPE "public"."device_family" AS ENUM('mavic', 'mini3', 'gopro', 'iphone', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."visibility" AS ENUM('local', 'team');--> statement-breakpoint
CREATE TABLE "asset_tags" (
	"asset_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "asset_tags_asset_id_tag_id_pk" PRIMARY KEY("asset_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"filename" text NOT NULL,
	"ext" text NOT NULL,
	"width" integer,
	"height" integer,
	"device_family" "device_family" DEFAULT 'unknown' NOT NULL,
	"device_model" text,
	"capture_type" text NOT NULL,
	"has_gps" boolean DEFAULT false NOT NULL,
	"gps_lat" double precision,
	"gps_lng" double precision,
	"duration_s" double precision,
	"codec" text,
	"bitrate_kbps" integer,
	"captured_at" timestamp with time zone,
	"project" text NOT NULL,
	"client" text,
	"pilot" text,
	"payload" text,
	"mission_id" text,
	"location_name" text,
	"consent" "consent",
	"deliverable" "deliverable",
	"notes" text,
	"keeper" boolean DEFAULT false NOT NULL,
	"featured" boolean DEFAULT false NOT NULL,
	"needs_color" boolean DEFAULT false NOT NULL,
	"needs_sync" boolean DEFAULT false NOT NULL,
	"sha1" text NOT NULL,
	"raw_path" text,
	"proxy_path" text,
	"thumbnail_path" text,
	"still_path" text,
	"live_photo_peer" uuid,
	"uploaded_by_id" text,
	"reviewed_by_id" text,
	"review_state" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"client" text,
	"title" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"booking_id" text,
	"flight_id" uuid,
	"owner_id" text,
	"visibility" "visibility" DEFAULT 'local' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"color" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "asset_tags" ADD CONSTRAINT "asset_tags_asset_id_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset_tags" ADD CONSTRAINT "asset_tags_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "assets_sha1_idx" ON "assets" USING btree ("sha1");--> statement-breakpoint
CREATE INDEX "assets_project_client_idx" ON "assets" USING btree ("project","client");--> statement-breakpoint
CREATE UNIQUE INDEX "projects_slug_idx" ON "projects" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "tags_name_idx" ON "tags" USING btree ("name");