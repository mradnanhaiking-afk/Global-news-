import { createClient } from "@supabase/supabase-js";

// Supabase project credentials
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Database connection
if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error("Supabase configuration is missing.");
}

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);
