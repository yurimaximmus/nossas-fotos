// Autenticação - Login privado apenas para os dois emails autorizados

document.addEventListener('DOMContentLoaded', async () => {
  // Se já estiver logado, redireciona
  const session = await checkAuth();
  if (session && window.location.pathname.includes('login.html')) {
    window.location.href = 'index.html';
    return;
  }

  const loginForm = document.getElementById('login-form');
  const errorMsg = document.getElementById('error-message');
  const loadingOverlay = document.getElementById('loading-overlay');

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const email = document.getElementById('email').value.trim().toLowerCase();
      const password = document.getElementById('password').value;

      // Validação local dos emails autorizados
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

        if (error) {
          showError('Email ou senha incorretos.');
          showLoading(false);
          return;
        }

        // Verificação extra de autorização
        if (!AUTHORIZED_EMAILS.includes(data.user.email?.toLowerCase())) {
          await supabaseClient.auth.signOut();
          showError('Acesso não autorizado.');
          showLoading(false);
          return;
        }

        // Sucesso - redireciona
        window.location.href = 'index.html';
      } catch (err) {
        showError('Erro ao conectar. Tente novamente.');
        showLoading(false);
      }
    });
  }

  function showError(msg) {
    if (errorMsg) {
      errorMsg.textContent = msg;
      errorMsg.style.display = 'block';
      setTimeout(() => {
        errorMsg.style.display = 'none';
      }, 4000);
    }
  }

  function showLoading(show) {
    if (loadingOverlay) {
      loadingOverlay.style.display = show ? 'flex' : 'none';
    }
  }
});
