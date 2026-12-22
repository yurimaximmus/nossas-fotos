// Inicialização centralizada e protegida contra carregamento duplicado.
// O CDN do Supabase deve ser carregado antes deste arquivo.
(() => {
  if (window.supabaseClient && window.checkAuth && window.getPrivatePhotoUrl) {
    return;
  }

  if (!window.supabase || typeof window.supabase.createClient !== 'function') {
    console.error('A biblioteca Supabase não foi carregada. Verifique a conexão com o CDN.');
    window.supabaseInitError = new Error('Biblioteca Supabase indisponível.');
    return;
  }

  const SUPABASE_URL = 'https://itjtrdojbpooplzsmciz.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_gkM_ofivorgBrlnvmsWAug__KacjVN3';
  const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const AUTHORIZED_EMAILS = [
    'ymaximmus10@gmail.com',
    'amandinhadallan@gmail.com'
  ];

  async function checkAuth() {
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) {
      console.error('Erro ao verificar sessão:', error);
      return null;
    }
    const session = data?.session || null;
    if (!session) return null;
    const email = session.user?.email?.toLowerCase();
    if (!AUTHORIZED_EMAILS.includes(email)) {
      await supabaseClient.auth.signOut();
      return null;
    }
    return session;
  }

  async function getCurrentUser() {
    const session = await checkAuth();
    return session?.user || null;
  }

  async function logout() {
    await supabaseClient.auth.signOut();
    window.location.href = 'login.html';
  }

  async function getPrivatePhotoUrl(path) {
    if (!path) return '';
    const { data, error } = await supabaseClient.storage
      .from('photos')
      .createSignedUrl(path, 3600);
    if (error) {
      console.error('Erro ao gerar URL temporária da foto:', path, error);
      return '';
    }
    return data?.signedUrl || '';
  }

  window.supabaseClient = supabaseClient;
  window.AUTHORIZED_EMAILS = AUTHORIZED_EMAILS;
  window.checkAuth = checkAuth;
  window.getCurrentUser = getCurrentUser;
  window.logout = logout;
  window.getPrivatePhotoUrl = getPrivatePhotoUrl;

  // Encaminha sessões de recuperação para a tela de criação de nova senha.
  supabaseClient.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY' &&
        !window.location.pathname.endsWith('/reset-password.html')) {
      window.location.replace(
        new URL('reset-password.html', window.location.href).toString()
      );
    }
  });
})();
