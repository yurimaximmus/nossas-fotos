// ============================================
// NOSSO ÁLBUM ❤️ - AUTENTICAÇÃO
// O cliente Supabase e as funções compartilhadas
// são inicializados exclusivamente em js/supabase.js.
// ============================================

document.addEventListener('DOMContentLoaded', async () => {
  const loginForm = document.getElementById('login-form');
  const errorMsg = document.getElementById('error-message');
  const loadingOverlay = document.getElementById('loading-overlay');

  const showError = (message) => {
    if (!errorMsg) {
      alert(message);
      return;
    }
    errorMsg.textContent = message;
    errorMsg.style.display = 'block';
  };

  const showLoading = (show) => {
    if (loadingOverlay) {
      loadingOverlay.style.display = show ? 'flex' : 'none';
    }
  };

  try {
    const session = await checkAuth();
    if (session) {
      window.location.replace('index.html');
      return;
    }
  } catch (error) {
    console.error('Erro ao verificar autenticação:', error);
  }

  if (!loginForm) return;

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const email = document.getElementById('email').value.trim().toLowerCase();
    const password = document.getElementById('password').value;

    if (errorMsg) errorMsg.style.display = 'none';

    if (!AUTHORIZED_EMAILS.includes(email)) {
      showError('Acesso restrito. Apenas usuários autorizados.');
      return;
    }

    showLoading(true);

    try {
      const { data, error } = await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      const authenticatedEmail = data.user?.email?.toLowerCase();
      if (!AUTHORIZED_EMAILS.includes(authenticatedEmail)) {
        await supabaseClient.auth.signOut();
        throw new Error('Acesso não autorizado.');
      }

      window.location.replace('index.html');
    } catch (error) {
      console.error('Erro no login:', error);
      showError(
        error.message === 'Acesso não autorizado.'
          ? error.message
          : 'E-mail ou senha incorretos. Verifique os dados e tente novamente.'
      );
      showLoading(false);
    }
  });
});
