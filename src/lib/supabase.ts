
import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

let supabase: SupabaseClient | null = null;

if (supabaseUrl && supabaseAnonKey) {
    const cleanSupabaseUrl = supabaseUrl.replace(/\/$/, '');
    supabase = createClient(cleanSupabaseUrl, supabaseAnonKey, {
        global: {
            headers: {
                'apikey': supabaseAnonKey
            }
        }
    });
}

export { supabase };
