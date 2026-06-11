const { createClient } = require('@supabase/supabase-js');
const ws = require('ws');

const supabaseUrl = 'https://fgbupyfhbhshdmzohttl.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZnYnVweWZoYmhzaGRtem9odHRsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA3NDQ5MjQsImV4cCI6MjA5NjMyMDkyNH0.kgYMPWqiG6EAsf4OIlkn9Z7YVWR55NLszlzbqS9QBqk';

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false },
  realtime: { transport: ws },
  global: { fetch: fetch }
});

async function checkLogin() {
    console.log("Testing logins...");
    let { data, error } = await supabase.auth.signInWithPassword({
        email: 'donante@redalimento.local',
        password: 'password123'
    });
    console.log("LOGIN 1 (donante@redalimento.local):", error ? JSON.stringify(error) : "Success");

    let { data: d2, error: e2 } = await supabase.auth.signInWithPassword({
        email: 'donante_prueba123@gmail.com',
        password: 'password123'
    });
    console.log("LOGIN 2 (donante_prueba123@gmail.com):", e2 ? JSON.stringify(e2) : "Success");
}

checkLogin();
