document.addEventListener('DOMContentLoaded', async () => {
  const form = document.getElementById('reset-form');
  const message = document.getElementById('reset-message');
  const submit = document.getElementById('reset-submit');
  const backLink = document.getElementById('back-to-login');

  const showMessage = (text, type = 'info') => {
    message.textContent = text;
    message.className = 'reset-message ' + type;
    message.hidden = false;
  };
  const showForm = () => { form.hidden = false; message.hidden = true; };

  if (!window.supabaseClient) {
    showMessage('Não foi possível conectar ao serviço. Atualize a página e tente novamente.', 'error');
    return;
  }

  window.supabaseClient.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') showForm();
  });

  try {
    const { data, error } = await window.supabaseClient.auth.getSession();
    if (error) throw error;
    if (data.session) {
      showForm();
    } else {
      showMessage('Este link não está mais válido ou já foi utilizado. Solicite um novo e-mail de recuperação e abra o link mais recente.', 'error');
    }
  } catch (error) {
    console.error('Falha ao validar link de recuperação:', error);
    showMessage('Não foi possível validar o link. Solicite um novo e-mail de recuperação.', 'error');
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const password = document.getElementById('new-password').value;
    const confirmation = document.getElementById('confirm-password').value;

    if (password.length < 6) return showMessage('A senha precisa ter pelo menos 6 caracteres.', 'error');
    if (password !== confirmation) return showMessage('As senhas não coincidem. Confira os dois campos.', 'error');

    submit.disabled = true;
    submit.textContent = 'Salvando...';
    try {
      const { error } = await window.supabaseClient.auth.updateUser({ password });
      if (error) throw error;

      showMessage('Senha alterada com sucesso! Agora você pode entrar com a nova senha.', 'success');
      form.hidden = true;
      await window.supabaseClient.auth.signOut();
      backLink.textContent = 'Ir para o login';
    } catch (error) {
      console.error('Erro ao atualizar senha:', error);
      showMessage(
        error.message?.toLowerCase().includes('same password')
          ? 'Escolha uma senha diferente da senha anterior.'
          : 'Não foi possível alterar a senha. Solicite um novo link e tente novamente.',
        'error'
      );
    } finally {
      submit.disabled = false;
      submit.textContent = 'Salvar nova senha';
    }
  });
});
