-- ============================================================================
-- MOBILE CARD MANAGER - SUPABASE DATABASE SCHEMA & INITIAL SETUP
-- Run this script in your Supabase Project: SQL Editor -> New Query -> Run
-- ============================================================================

-- 1. Create Boxes Table
CREATE TABLE IF NOT EXISTS public.boxes (
    box_id TEXT PRIMARY KEY,
    box_number TEXT UNIQUE NOT NULL,
    description TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

-- 2. Create Mobile Models Table
CREATE TABLE IF NOT EXISTS public.mobile_models (
    model_id TEXT PRIMARY KEY,
    brand TEXT NOT NULL,
    model_name TEXT NOT NULL,
    display_size_inches NUMERIC(5,2),
    display_size_cm NUMERIC(5,2),
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    CONSTRAINT unique_brand_model UNIQUE (brand, model_name)
);

-- 3. Create Tempered Cards Table
CREATE TABLE IF NOT EXISTS public.cards (
    card_id TEXT PRIMARY KEY,
    card_name TEXT NOT NULL,
    box_id TEXT REFERENCES public.boxes(box_id) ON DELETE SET NULL,
    card_image_url TEXT DEFAULT '',
    description TEXT DEFAULT '',
    display_size_inches NUMERIC(5,2),
    display_size_cm NUMERIC(5,2),
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

-- 4. Create Card Compatibility Table (Many-to-Many join between Cards and Models)
CREATE TABLE IF NOT EXISTS public.card_compatibility (
    compatibility_id TEXT PRIMARY KEY,
    card_id TEXT REFERENCES public.cards(card_id) ON DELETE CASCADE,
    model_id TEXT REFERENCES public.mobile_models(model_id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    CONSTRAINT unique_card_model UNIQUE (card_id, model_id)
);

-- 5. Performance Indexes
CREATE INDEX IF NOT EXISTS idx_boxes_number ON public.boxes(box_number);
CREATE INDEX IF NOT EXISTS idx_models_brand_name ON public.mobile_models(brand, model_name);
CREATE INDEX IF NOT EXISTS idx_models_size_inches ON public.mobile_models(display_size_inches);
CREATE INDEX IF NOT EXISTS idx_cards_box ON public.cards(box_id);
CREATE INDEX IF NOT EXISTS idx_compat_card ON public.card_compatibility(card_id);
CREATE INDEX IF NOT EXISTS idx_compat_model ON public.card_compatibility(model_id);

-- 6. Enable Row Level Security (RLS) & Allow Anonymous Access for Shop Operations
ALTER TABLE public.boxes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mobile_models ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.card_compatibility ENABLE ROW LEVEL SECURITY;

-- Grant PostgreSQL table permissions to anon and authenticated roles
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated;

-- Drop existing policies if re-running
DROP POLICY IF EXISTS "Public access to boxes" ON public.boxes;
DROP POLICY IF EXISTS "Public access to mobile_models" ON public.mobile_models;
DROP POLICY IF EXISTS "Public access to cards" ON public.cards;
DROP POLICY IF EXISTS "Public access to card_compatibility" ON public.card_compatibility;

-- Create full open policies for anon (Shop Web App)
CREATE POLICY "Public access to boxes" ON public.boxes FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Public access to mobile_models" ON public.mobile_models FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Public access to cards" ON public.cards FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Public access to card_compatibility" ON public.card_compatibility FOR ALL TO anon USING (true) WITH CHECK (true);

-- 7. Storage Bucket for Packaging Photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('card-photos', 'card-photos', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Allow public uploads and downloads to card-photos bucket
DROP POLICY IF EXISTS "Public photos select" ON storage.objects;
DROP POLICY IF EXISTS "Public photos insert" ON storage.objects;
DROP POLICY IF EXISTS "Public photos update" ON storage.objects;
DROP POLICY IF EXISTS "Public photos delete" ON storage.objects;

CREATE POLICY "Public photos select" ON storage.objects FOR SELECT TO anon USING (bucket_id = 'card-photos');
CREATE POLICY "Public photos insert" ON storage.objects FOR INSERT TO anon WITH CHECK (bucket_id = 'card-photos');
CREATE POLICY "Public photos update" ON storage.objects FOR UPDATE TO anon USING (bucket_id = 'card-photos');
CREATE POLICY "Public photos delete" ON storage.objects FOR DELETE TO anon USING (bucket_id = 'card-photos');

-- ============================================================================
-- Schema initialization complete!
-- Database is ready for clean production use without dummy data.
-- ============================================================================
