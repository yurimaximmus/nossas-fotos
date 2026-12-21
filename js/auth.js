
 // ============================================
 // NOSSO ÁLBUM ❤️ - AUTENTICAÇÃO
 // Acesso exclusivo para Yuri e Amanda
 // ============================================

const SUPABASE_URL = 'https://itjtrdojbpooplzsmciz.supabase.co';

const SUPABASE_ANON_KEY =
  'sb_publishable_gkM_ofivorgBrlnvmsWAug__KacjVN3';

const AUTHORIZED_EMAILS = [
  'ymaximmus10@gmail.com',
  'amandinhadallan@gmail.com'
];

// Inicializar Supabase
const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  }
);

// Disponibilizar globalmente
window.supabaseClient = supabaseClient;
window.AUTHORIZED_EMAILS = AUTHORIZED_EMAILS;

// ============================================
// VERIFICAR AUTENTICAÇÃO
// ============================================

async function checkAuth() {
  try {
    const {
      data: { session },
      error
    } = await supabaseClient.auth.getSession();

    if (error) {
      console.error('Erro ao verificar sessão:', error);
      return null;
    }

    if (!session || !session.user) {
      return null;
    }

    const email = session.user.email?.toLowerCase();

    if (!AUTHORIZED_EMAILS.includes(email)) {
      await supabaseClient.auth.signOut();
      return null;
    }

    return session;

  } catch (error) {
    console.error('Erro de autenticação:', error);
    return null;
  }
}

// ============================================
// USUÁRIO ATUAL
// ============================================

async function getCurrentUser() {
  const session = await checkAuth();
  return session ? session.user : null;
}

// ============================================
// LOGIN
// ============================================

async function login(email, password) {
  email = email.trim().toLowerCase();

  if (!AUTHORIZED_EMAILS.includes(email)) {
    throw new Error('Acesso restrito a usuários autorizados.');
  }

  const { data, error } =
    await supabaseClient.auth.signInWithPassword({
      email,
      password
    });

  if (error) {
    throw new Error('E-mail ou senha incorretos.');
  }

  if (!AUTHORIZED_EMAILS.includes(
    data.user.email?.toLowerCase()
  )) {
    await supabaseClient.auth.signOut();
    throw new Error('Usuário não autorizado.');
  }

  return data;
}

// ============================================
// LOGOUT
// ============================================

async function logout() {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    console.error('Erro ao sair:', error);
    alert('Não foi possível sair da conta.');
    return;
  }

  window.location.href = 'login.html';
}

// ============================================
// FORMULÁRIO DE LOGIN
// ============================================

document.addEventListener('DOMContentLoaded', async () => {

  const loginForm = document.getElementById('login-form');

  const errorMsg = document.getElementById('error-message');

  const loadingOverlay =
    document.getElementById('loading-overlay');

  function showError(message) {
    if (!errorMsg) {
      alert(message);
      return;
    }

    errorMsg.textContent = message;
    errorMsg.style.display = 'block';
  }

  function showLoading(show) {
    if (loadingOverlay) {
      loadingOverlay.style.display =
        show ? 'flex' : 'none';
    }
  }

  // Redirecionar se já estiver autenticado
  if (window.location.pathname.endsWith('login.html')) {
    const session = await checkAuth();

    if (session) {
      window.location.href = 'index.html';
      return;
    }
  }

  if (!loginForm) return;

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const email =
      document.getElementById('email').value;

    const password =
      document.getElementById('password').value;

    showLoading(true);

    if (errorMsg) {
      errorMsg.style.display = 'none';
    }

    try {
      await login(email, password);

      window.location.href = 'index.html';

    } catch (error) {
      console.error('Erro no login:', error);
      showError(error.message);

    } finally {
      showLoading(false);
    }
  });

});

// ============================================
// EXPORTAR FUNÇÕES
// ============================================

window.checkAuth = checkAuth;
window.getCurrentUser = getCurrentUser;
window.login = login;
window.logout = logout;
