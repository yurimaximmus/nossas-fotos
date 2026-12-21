
// ============================================
// NOSSO ÁLBUM ❤️
// Upload de fotografias
// Supabase Storage PRIVADO
// ============================================

document.addEventListener('DOMContentLoaded', () => {

  const uploadInput = document.getElementById('upload-input');
  const uploadArea = document.getElementById('upload-area');
  const previewContainer = document.getElementById('preview-container');
  const uploadBtn = document.getElementById('upload-btn');

  const progressBar = document.getElementById('upload-progress');
  const progressFill = document.getElementById('progress-fill');
  const progressText = document.getElementById('progress-text');

  let selectedFiles = [];

  // Selecionar arquivos
  if (uploadArea && uploadInput) {

    uploadArea.addEventListener('click', () => {
      uploadInput.click();
    });

    uploadArea.addEventListener('dragover', event => {
      event.preventDefault();
      uploadArea.classList.add('dragover');
    });

    uploadArea.addEventListener('dragleave', () => {
      uploadArea.classList.remove('dragover');
    });

    uploadArea.addEventListener('drop', event => {
      event.preventDefault();
      uploadArea.classList.remove('dragover');

      handleFiles(event.dataTransfer.files);
    });

  }

  if (uploadInput) {
    uploadInput.addEventListener('change', event => {
      handleFiles(event.target.files);
    });
  }


  // Processar arquivos
  function handleFiles(files) {

    const newFiles = Array.from(files).filter(file =>
      file.type.startsWith('image/')
    );

    selectedFiles = [...selectedFiles, ...newFiles];

    renderPreviews();
  }


  // Mostrar prévias
  function renderPreviews() {

    if (previewContainer) {

      previewContainer.innerHTML = selectedFiles.map((file, index) => {

        const previewUrl = URL.createObjectURL(file);

        return `
          <div class="preview-item">

            <img
              src="${previewUrl}"
              alt="Prévia da fotografia"
            >

            <button
              class="remove-preview"
              onclick="removePreview(${index})"
              type="button"
            >
              ×
            </button>

          </div>
        `;

      }).join('');

    }

    if (uploadBtn) {

      uploadBtn.disabled = selectedFiles.length === 0;

      uploadBtn.textContent = selectedFiles.length > 0
        ? `Enviar ${selectedFiles.length} foto(s)`
        : 'Selecionar fotos';

    }

  }


  // Remover prévia
  window.removePreview = index => {

    selectedFiles.splice(index, 1);

    renderPreviews();

  };


  // Enviar fotografias
  if (uploadBtn) {

    uploadBtn.addEventListener('click', async () => {

      if (selectedFiles.length === 0) return;

      const albumId =
        new URLSearchParams(window.location.search).get('id') ||
        document.getElementById('album-select')?.value;

      if (!albumId) {
        alert('Selecione um álbum primeiro.');
        return;
      }

      const user = await getCurrentUser();

      if (!user) {
        window.location.href = 'login.html';
        return;
      }

      uploadBtn.disabled = true;

      if (progressBar) {
        progressBar.style.display = 'block';
      }

      let uploaded = 0;
      let failed = 0;

      const total = selectedFiles.length;

      const filesToUpload = [...selectedFiles];

      for (const file of filesToUpload) {

        let uploadedPath = null;

        try {

          // Nome único para cada arquivo
          const extension = file.name.split('.').pop();

          const fileName =
            `${crypto.randomUUID()}.${extension}`;

          const path = `${albumId}/${fileName}`;

          // Enviar para Storage privado
          const { error: uploadError } =
            await supabaseClient.storage
              .from('photos')
              .upload(path, file, {
                cacheControl: '3600',
                upsert: false,
                contentType: file.type
              });

          if (uploadError) throw uploadError;

          uploadedPath = path;

          // Registrar no banco
          const { error: dbError } = await supabaseClient
            .from('photos')
            .insert({
              album_id: albumId,
              storage_path: path,
              caption: '',
              uploaded_by: user.id,
              file_name: file.name,
              file_size: file.size
            });

          if (dbError) throw dbError;

          uploaded++;

        } catch (error) {

          console.error('Erro no envio:', error);

          failed++;

          // Limpar arquivo se o registro no banco falhou
          if (uploadedPath) {

            await supabaseClient.storage
              .from('photos')
              .remove([uploadedPath]);

          }

        }

        // Atualizar progresso
        const processed = uploaded + failed;

        const percent = Math.round(
          (processed / total) * 100
        );

        if (progressFill) {
          progressFill.style.width = percent + '%';
        }

        if (progressText) {
          progressText.textContent =
            `${processed} de ${total} processadas`;
        }

      }

      // Limpar seleção
      selectedFiles = [];

      if (previewContainer) {
        previewContainer.innerHTML = '';
      }

      if (uploadInput) {
        uploadInput.value = '';
      }

      if (progressBar) {
        progressBar.style.display = 'none';
      }

      if (uploadBtn) {
        uploadBtn.disabled = false;
        uploadBtn.textContent = 'Selecionar fotos';
      }

      // Resultado
      if (failed === 0) {

        alert('Todas as fotografias foram enviadas com sucesso! ❤️');

      } else {

        alert(
          `${uploaded} foto(s) enviada(s).\n` +
          `${failed} foto(s) não puderam ser enviadas.`
        );

      }

      // Atualizar álbum
      if (typeof loadAlbum === 'function') {
        await loadAlbum(albumId);
      }

      // Atualizar fotos recentes, se disponível
      if (typeof loadRecentPhotos === 'function') {
        await loadRecentPhotos();
      }

    });

  }

});
