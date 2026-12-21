// Configuração do Supabase
// IMPORTANTE: Substitua pelas suas chaves do projeto Supabase
// Nunca exponha a service_role key no frontend

const SUPABASE_URL = 'https://SEU_PROJETO.supabase.co';
const SUPABASE_ANON_KEY = 'SUA_ANON_KEY_AQUI';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Emails autorizados (somente estes dois podem acessar)
const AUTHORIZED_EMAILS = [
  'ymaximmus10@gmail.com',
  'amandinhadallan@gmail.com'
];

// Verificar se o usuário está autenticado e autorizado
async function checkAuth() {
  const { data: { session }, error } = await supabaseClient.auth.getSession();
  
  if (error || !session) {
    return null;
  }
  
  const email = session.user.email?.toLowerCase();
  if (!AUTHORIZED_EMAILS.includes(email)) {
    await supabaseClient.auth.signOut();
    return null;
  }
  
  return session;
}

// Obter usuário atual
async function getCurrentUser() {
  const session = await checkAuth();
  return session ? session.user : null;
}

// Logout
async function logout() {
  await supabaseClient.auth.signOut();
  window.location.href = 'login.html';
}

// Exportar para uso global
window.supabaseClient = supabaseClient;
window.checkAuth = checkAuth;
window.getCurrentUser = getCurrentUser;
window.logout = logout;
window.AUTHORIZED_EMAILS = AUTHORIZED_EMAILS;
