
// ============================================
// NOSSO ÁLBUM ❤️ - Gerenciamento de Álbuns
// Versão corrigida - Supabase Auth + Storage privado
// ============================================

// Verificar sessão do Supabase
async function getActiveSession() {
  const { data, error } = await supabaseClient.auth.getSession();

  if (error) {
    console.error('Erro ao verificar sessão:', error);
    throw error;
  }

  return data.session;
}

// Escapar textos para evitar problemas de HTML
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[char]);
}

// Criar URL temporária para fotos do Storage privado
async function getPrivatePhotoUrl(path) {
  if (!path) return '';

  const { data, error } = await supabaseClient
    .storage
    .from('photos')
    .createSignedUrl(path, 3600);

  if (error) {
    console.error('Erro ao gerar URL da foto:', error);
    return '';
  }

  return data.signedUrl;
}

// Inicialização
document.addEventListener('DOMContentLoaded', async () => {
  try {
    const session = await getActiveSession();

    if (!session) {
      window.location.href = 'login.html';
      return;
    }

    console.log('Usuário autenticado:', session.user.email);

    // Página de álbuns
    if (document.getElementById('albums-grid')) {
      await loadAlbums();
    }

    // Página de álbum individual
    if (document.getElementById('album-photos')) {
      const params = new URLSearchParams(window.location.search);
      const albumId = params.get('id');

      if (albumId) {
        await loadAlbum(albumId);
      }
    }

    // Modal de criação e edição
    const createBtn = document.getElementById('create-album-btn');
    const albumModal = document.getElementById('album-modal');
    const albumForm = document.getElementById('album-form');
    const closeAlbumModal = document.getElementById('close-album-modal');

    if (createBtn && albumModal) {
      createBtn.addEventListener('click', () => {
        document.getElementById('album-id').value = '';
        document.getElementById('album-name').value = '';
        document.getElementById('album-description').value = '';

        document.getElementById('modal-title').textContent = 'Novo Álbum';

        albumModal.classList.add('active');
      });
    }

    if (closeAlbumModal && albumModal) {
      closeAlbumModal.addEventListener('click', () => {
        albumModal.classList.remove('active');
      });
    }

    if (albumForm) {
      albumForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const currentSession = await getActiveSession();

        if (!currentSession) {
          alert('Sua sessão expirou. Entre novamente.');
          window.location.href = 'login.html';
          return;
        }

        const id = document.getElementById('album-id').value;
        const name = document.getElementById('album-name').value.trim();
        const description = document.getElementById('album-description').value.trim();

        if (!name) {
          alert('Digite o nome do álbum.');
          return;
        }

        try {
          let result;

          if (id) {
            result = await supabaseClient
              .from('albums')
              .update({
                name,
                description,
                updated_at: new Date().toISOString()
              })
              .eq('id', id);

          } else {
            result = await supabaseClient
              .from('albums')
              .insert({
                name,
                description,
                created_by: currentSession.user.id
              });
          }

          if (result.error) throw result.error;

          albumModal.classList.remove('active');

          await loadAlbums();

        } catch (err) {
          console.error('Erro ao salvar álbum:', err);
          alert('Não foi possível salvar o álbum: ' + err.message);
        }
      });
    }

  } catch (err) {
    console.error('Erro na inicialização:', err);
    alert('Erro ao verificar sua autenticação. Entre novamente.');
  }
});

// ============================================
// CARREGAR TODOS OS ÁLBUNS
// ============================================

async function loadAlbums() {
  const grid = document.getElementById('albums-grid');

  if (!grid) return;

  grid.innerHTML = '<div class="loading-spinner"></div>';

  try {
    const session = await getActiveSession();

    if (!session) {
      window.location.href = 'login.html';
      return;
    }

    const { data: albums, error } = await supabaseClient
      .from('albums')
      .select('*, photos(count)')
      .order('created_at', { ascending: true });

    if (error) throw error;

    if (!albums || albums.length === 0) {
      grid.innerHTML = `
        <div class="empty-state full-width">
          <p>Nenhum álbum ainda. Crie o primeiro!</p>
        </div>
      `;
      return;
    }

    const cards = await Promise.all(albums.map(async album => {
      const count = album.photos?.[0]?.count || 0;

      let cover = '';

      if (album.cover_path) {
        cover = await getPrivatePhotoUrl(album.cover_path);
      }

      if (!cover) {
        cover = `data:image/svg+xml,${encodeURIComponent(`
          <svg xmlns="http://www.w3.org/2000/svg"
               width="400" height="300"
               viewBox="0 0 400 300">
            <rect fill="#F8E8E9" width="400" height="300"/>
            <text fill="#783F4B"
                  font-family="serif"
                  font-size="24"
                  x="50%" y="50%"
                  text-anchor="middle"
                  dy=".3em">
              ❤️
            </text>
          </svg>
        `)}`;
      }

      return `
        <div class="album-card fade-in"
             onclick="window.location.href='album.html?id=${encodeURIComponent(album.id)}'">

          <div class="album-cover">
            <img src="${cover}"
                 alt="${escapeHtml(album.name)}"
                 loading="lazy">

            <div class="album-overlay">
              <span class="photo-count">${count} fotos</span>
            </div>
          </div>

          <div class="album-info">
            <h3>${escapeHtml(album.name)}</h3>
            <p>${escapeHtml(album.description || '')}</p>
          </div>

        </div>
      `;
    }));

    grid.innerHTML = cards.join('');

  } catch (err) {
    console.error('Erro ao carregar álbuns:', err);

    grid.innerHTML = `
      <p class="error">
        Erro ao carregar álbuns: ${escapeHtml(err.message)}
      </p>
    `;
  }
}

// ============================================
// CARREGAR ÁLBUM INDIVIDUAL
// ============================================

async function loadAlbum(albumId) {
  const titleEl = document.getElementById('album-title');
  const descEl = document.getElementById('album-description');
  const photosGrid = document.getElementById('album-photos');

  const editBtn = document.getElementById('edit-album-btn');
  const deleteBtn = document.getElementById('delete-album-btn');

  if (!photosGrid) return;

  try {
    const session = await getActiveSession();

    if (!session) {
      window.location.href = 'login.html';
      return;
    }

    photosGrid.innerHTML = '<div class="loading-spinner"></div>';

    const { data: album, error } = await supabaseClient
      .from('albums')
      .select('*')
      .eq('id', albumId)
      .single();

    if (error) throw error;

    if (!album) {
      photosGrid.innerHTML = '<p class="error">Álbum não encontrado.</p>';
      return;
    }

    if (titleEl) titleEl.textContent = album.name;

    if (descEl) {
      descEl.textContent = album.description || '';
    }

    // Editar álbum
    if (editBtn) {
      editBtn.onclick = () => {
        document.getElementById('album-id').value = album.id;

        document.getElementById('album-name').value = album.name;

        document.getElementById('album-description').value =
          album.description || '';

        document.getElementById('modal-title').textContent = 'Editar Álbum';

        document.getElementById('album-modal').classList.add('active');
      };
    }

    // Excluir álbum
    if (deleteBtn) {
      deleteBtn.onclick = async () => {
        if (!confirm('Tem certeza que deseja excluir este álbum e todas as fotos?')) {
          return;
        }

        try {
          // Buscar fotos para remover os arquivos do Storage
          const { data: albumPhotos, error: photosError } =
            await supabaseClient
              .from('photos')
              .select('storage_path')
              .eq('album_id', albumId);

          if (photosError) throw photosError;

          const paths = (albumPhotos || [])
            .map(photo => photo.storage_path)
            .filter(Boolean);

          // Remover arquivos do Storage
          if (paths.length > 0) {
            const { error: storageError } = await supabaseClient
              .storage
              .from('photos')
              .remove(paths);

            if (storageError) throw storageError;
          }

          // Excluir álbum (fotos e favoritos são excluídos pelo CASCADE)
          const { error: deleteError } = await supabaseClient
            .from('albums')
            .delete()
            .eq('id', albumId);

          if (deleteError) throw deleteError;

          window.location.href = 'albums.html';

        } catch (err) {
          console.error('Erro ao excluir álbum:', err);
          alert('Erro ao excluir álbum: ' + err.message);
        }
      };
    }

    // Buscar fotografias
    const { data: photos, error: photoError } = await supabaseClient
      .from('photos')
      .select('*')
      .eq('album_id', albumId)
      .order('created_at', { ascending: false });

    if (photoError) throw photoError;

    if (!photos || photos.length === 0) {
      window.currentAlbumPhotos = [];

      photosGrid.innerHTML = `
        <div class="empty-state full-width">
          <p>Este álbum ainda está vazio.</p>

          <button class="btn btn-primary"
            onclick="document.getElementById('upload-input').click()">
            Adicionar fotos
          </button>
        </div>
      `;

      return;
    }

    // Buscar favoritos
    const { data: favorites, error: favError } = await supabaseClient
      .from('favorites')
      .select('photo_id')
      .eq('user_id', session.user.id);

    if (favError) throw favError;

    const favIds = new Set(
      (favorites || []).map(favorite => favorite.photo_id)
    );

    // Criar URLs temporárias das fotografias
    const photosWithUrls = await Promise.all(
      photos.map(async photo => ({
        ...photo,
        signedUrl: await getPrivatePhotoUrl(photo.storage_path)
      }))
    );

    window.currentAlbumPhotos = photosWithUrls;

    photosGrid.innerHTML = photosWithUrls.map((photo, index) => `
      <div class="photo-card fade-in">

        <img src="${photo.signedUrl}"
             alt="${escapeHtml(photo.caption || '')}"
             onclick="openLightbox(${index})"
             loading="lazy">

        <div class="photo-actions">

          <button class="fav-btn ${favIds.has(photo.id) ? 'favorited' : ''}"
            onclick="event.stopPropagation(); toggleFavorite('${photo.id}', this)">

            ${favIds.has(photo.id) ? '♥' : '♡'}

          </button>

          <button class="delete-photo-btn"
            onclick="event.stopPropagation(); deletePhoto('${photo.id}')">

            🗑

          </button>

        </div>
      </div>
    `).join('');

  } catch (err) {
    console.error('Erro ao carregar álbum:', err);

    photosGrid.innerHTML = `
      <p class="error">
        Erro ao carregar álbum: ${escapeHtml(err.message)}
      </p>
    `;
  }
}

// ============================================
// EXCLUIR FOTOGRAFIA
// ============================================

async function deletePhoto(photoId) {
  if (!confirm('Excluir esta fotografia?')) return;

  try {
    const session = await getActiveSession();

    if (!session) {
      window.location.href = 'login.html';
      return;
    }

    const photo = (window.currentAlbumPhotos || [])
      .find(item => item.id === photoId);

    if (!photo) {
      throw new Error('Fotografia não encontrada.');
    }

    // Remover arquivo do Storage
    const { error: storageError } = await supabaseClient
      .storage
      .from('photos')
      .remove([photo.storage_path]);

    if (storageError) throw storageError;

    // Remover registro do banco
    const { error: dbError } = await supabaseClient
      .from('photos')
      .delete()
      .eq('id', photoId);

    if (dbError) throw dbError;

    // Favoritos são removidos automaticamente pelo CASCADE
    const params = new URLSearchParams(window.location.search);

    await loadAlbum(params.get('id'));

  } catch (err) {
    console.error('Erro ao excluir fotografia:', err);
    alert('Erro ao excluir fotografia: ' + err.message);
  }
}

// ============================================
// LIGHTBOX
// ============================================

let currentLightboxIndex = 0;

function openLightbox(index) {
  currentLightboxIndex = index;

  const photos = window.currentAlbumPhotos || [];

  if (!photos.length) return;

  const modal = document.getElementById('photo-modal');
  const img = document.getElementById('modal-image');
  const caption = document.getElementById('modal-caption');

  if (modal && img) {
    img.src = photos[index].signedUrl;

    if (caption) {
      caption.textContent =
        photos[index].caption || formatDate(photos[index].created_at);
    }

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }
}

function navigateLightbox(dir) {
  const photos = window.currentAlbumPhotos || [];

  if (!photos.length) return;

  currentLightboxIndex =
    (currentLightboxIndex + dir + photos.length) % photos.length;

  openLightbox(currentLightboxIndex);
}

// ============================================
// DISPONIBILIZAR FUNÇÕES GLOBALMENTE
// ============================================

window.deletePhoto = deletePhoto;
window.openLightbox = openLightbox;
window.navigateLightbox = navigateLightbox;
window.loadAlbums = loadAlbums;
window.loadAlbum = loadAlbum;
