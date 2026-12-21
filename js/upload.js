// Upload de fotografias para Supabase Storage

document.addEventListener('DOMContentLoaded', () => {
  const uploadInput = document.getElementById('upload-input');
  const uploadArea = document.getElementById('upload-area');
  const previewContainer = document.getElementById('preview-container');
  const uploadBtn = document.getElementById('upload-btn');
  const progressBar = document.getElementById('upload-progress');
  const progressFill = document.getElementById('progress-fill');
  const progressText = document.getElementById('progress-text');

  let selectedFiles = [];

  if (uploadArea) {
    uploadArea.addEventListener('click', () => uploadInput?.click());
    
    uploadArea.addEventListener('dragover', (e) => {
      e.preventDefault();
      uploadArea.classList.add('dragover');
    });
    
    uploadArea.addEventListener('dragleave', () => {
      uploadArea.classList.remove('dragover');
    });
    
    uploadArea.addEventListener('drop', (e) => {
      e.preventDefault();
      uploadArea.classList.remove('dragover');
      handleFiles(e.dataTransfer.files);
    });
  }

  if (uploadInput) {
    uploadInput.addEventListener('change', (e) => {
      handleFiles(e.target.files);
    });
  }

  function handleFiles(files) {
    selectedFiles = Array.from(files).filter(f => f.type.startsWith('image/'));
    
    if (previewContainer) {
      previewContainer.innerHTML = selectedFiles.map((file, i) => `
        <div class="preview-item">
          <img src="${URL.createObjectURL(file)}" alt="Preview">
          <button class="remove-preview" onclick="removePreview(${i})">×</button>
        </div>
      `).join('');
    }

    if (uploadBtn) {
      uploadBtn.disabled = selectedFiles.length === 0;
      uploadBtn.textContent = selectedFiles.length > 0 
        ? `Enviar ${selectedFiles.length} foto${selectedFiles.length > 1 ? 's' : ''}` 
        : 'Selecionar fotos';
    }
  }

  window.removePreview = (index) => {
    selectedFiles.splice(index, 1);
    handleFiles(selectedFiles);
  };

  if (uploadBtn) {
    uploadBtn.addEventListener('click', async () => {
      if (selectedFiles.length === 0) return;

      const albumId = new URLSearchParams(window.location.search).get('id') 
        || document.getElementById('album-select')?.value;

      if (!albumId) {
        alert('Selecione um álbum primeiro.');
        return;
      }

      const user = await getCurrentUser();
      if (!user) return;

      uploadBtn.disabled = true;
      if (progressBar) progressBar.style.display = 'block';

      let uploaded = 0;
      const total = selectedFiles.length;

      for (const file of selectedFiles) {
        try {
          const ext = file.name.split('.').pop();
          const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
          const path = `${albumId}/${fileName}`;

          // Upload para Storage
          const { error: uploadError } = await supabaseClient.storage
            .from('photos')
            .upload(path, file, {
              cacheControl: '3600',
              upsert: false
            });

          if (uploadError) throw uploadError;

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
          const percent = Math.round((uploaded / total) * 100);
          if (progressFill) progressFill.style.width = percent + '%';
          if (progressText) progressText.textContent = `${uploaded} de ${total} enviadas`;

        } catch (err) {
          console.error('Erro no upload:', err);
        }
      }

      // Limpar e recarregar
      selectedFiles = [];
      if (previewContainer) previewContainer.innerHTML = '';
      if (progressBar) progressBar.style.display = 'none';
      uploadBtn.disabled = false;
      uploadBtn.textContent = 'Selecionar fotos';
      
      // Recarregar álbum
      if (typeof loadAlbum === 'function') {
        loadAlbum(albumId);
      } else {
        window.location.reload();
      }
    });
  }
});
