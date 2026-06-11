const { createClient } = require('@supabase/supabase-js');

// Configuración de tu base de datos de entorno de desarrollo (de environment.ts)
const supabaseUrl = 'https://fgbupyfhbhshdmzohttl.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZnYnVweWZoYmhzaGRtem9odHRsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA3NDQ5MjQsImV4cCI6MjA5NjMyMDkyNH0.kgYMPWqiG6EAsf4OIlkn9Z7YVWR55NLszlzbqS9QBqk';

const supabase = createClient(supabaseUrl, supabaseKey);

const testUsers = [
  {
    email: 'donante@test.com',
    password: 'password123',
    name: 'Panadería La Prueba',
    role: 'donor',
    location: 'Madrid Centro'
  },
  {
    email: 'polinizador@test.com',
    password: 'password123',
    name: 'Voluntario Activo',
    role: 'pollinator',
    location: 'Vallecas'
  },
  {
    email: 'ong@test.com',
    password: 'password123',
    name: 'Banco de Alimentos Sur',
    role: 'receptor',
    location: 'Getafe'
  }
];

async function createUsers() {
  console.log('Iniciando la creación de usuarios de prueba...');

  for (const user of testUsers) {
    console.log(`\nCreando usuario: ${user.email} con rol: ${user.role}`);
    
    // 1. Sign up user
    const { data, error } = await supabase.auth.signUp({
      email: user.email,
      password: user.password,
      options: {
        data: {
          name: user.name,
          role: user.role,
          location: user.location
        }
      }
    });

    if (error) {
      console.error(`❌ Error creando ${user.email}:`, error.message);
      continue;
    }

    const userId = data.user.id;
    console.log(`✅ Usuario creado correctamente en auth.users con ID: ${userId}`);

    // 2. Insert into profiles (simulating what the frontend does)
    const { error: profileError } = await supabase
      .from('profiles')
      .upsert({
        id: userId,
        email: user.email,
        name: user.name,
        role: user.role,
        location: user.location
      });

    if (profileError) {
      console.error(`❌ Error insertando perfil en 'profiles':`, profileError.message);
    } else {
      console.log(`✅ Perfil guardado correctamente en la tabla 'profiles' con el rol de ${user.role}`);
    }
  }

  console.log('\n🎉 ¡Proceso finalizado! Ya puedes iniciar sesión con las cuentas.');
}

createUsers();
