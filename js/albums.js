// Gerenciamento de Álbuns

document.addEventListener('DOMContentLoaded', async () => {
  const session = await checkAuth();
  if (!session) {
    window.location.href = 'login.html';
    return;
  }

  if (document.getElementById('albums-grid')) {
    loadAlbums();
  }

  // Página de álbum individual
  if (document.getElementById('album-photos')) {
    const params = new URLSearchParams(window.location.search);
    const albumId = params.get('id');
    if (albumId) {
      loadAlbum(albumId);
    }
  }

  // Modal criar/editar álbum
  const createBtn = document.getElementById('create-album-btn');
  const albumModal = document.getElementById('album-modal');
  const albumForm = document.getElementById('album-form');
  const closeAlbumModal = document.getElementById('close-album-modal');

  if (createBtn) {
    createBtn.addEventListener('click', () => {
      document.getElementById('album-id').value = '';
      document.getElementById('album-name').value = '';
      document.getElementById('album-description').value = '';
      document.getElementById('modal-title').textContent = 'Novo Álbum';
      albumModal.classList.add('active');
    });
  }

  if (closeAlbumModal) {
    closeAlbumModal.addEventListener('click', () => albumModal.classList.remove('active'));
  }

  if (albumForm) {
    albumForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('album-id').value;
      const name = document.getElementById('album-name').value.trim();
      const description = document.getElementById('album-description').value.trim();

      if (!name) return;

      try {
        if (id) {
          await supabaseClient.from('albums').update({ name, description }).eq('id', id);
        } else {
          await supabaseClient.from('albums').insert({ name, description });
        }
        albumModal.classList.remove('active');
        loadAlbums();
      } catch (err) {
        console.error(err);
        alert('Erro ao salvar álbum.');
      }
    });
  }
});

async function loadAlbums() {
  const grid = document.getElementById('albums-grid');
  if (!grid) return;

  grid.innerHTML = '<div class="loading-spinner"></div>';

  try {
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

    grid.innerHTML = albums.map(album => {
      const count = album.photos?.[0]?.count || 0;
      const cover = album.cover_path 
        ? getPublicUrl(album.cover_path) 
        : 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"%3E%3Crect fill="%23F8E8E9" width="400" height="300"/%3E%3Ctext fill="%23783F4B" font-family="serif" font-size="24" x="50%25" y="50%25" text-anchor="middle" dy=".3em"%3E${encodeURIComponent(album.name)}%3C/text%3E%3C/svg%3E';

      return `
        <div class="album-card fade-in" onclick="window.location.href='album.html?id=${album.id}'">
          <div class="album-cover">
            <img src="${cover}" alt="${album.name}" loading="lazy">
            <div class="album-overlay">
              <span class="photo-count">${count} fotos</span>
            </div>
          </div>
          <div class="album-info">
            <h3>${album.name}</h3>
            <p>${album.description || ''}</p>
          </div>
        </div>
      `;
    }).join('');
  } catch (err) {
    console.error(err);
    grid.innerHTML = '<p class="error">Erro ao carregar álbuns.</p>';
  }
}

async function loadAlbum(albumId) {
  const titleEl = document.getElementById('album-title');
  const descEl = document.getElementById('album-description');
  const photosGrid = document.getElementById('album-photos');
  const editBtn = document.getElementById('edit-album-btn');
  const deleteBtn = document.getElementById('delete-album-btn');

  try {
    const { data: album, error } = await supabaseClient
      .from('albums')
      .select('*')
      .eq('id', albumId)
      .single();

    if (error || !album) {
      photosGrid.innerHTML = '<p class="error">Álbum não encontrado.</p>';
      return;
    }

    if (titleEl) titleEl.textContent = album.name;
    if (descEl) descEl.textContent = album.description || '';

    // Editar
    if (editBtn) {
      editBtn.onclick = () => {
        document.getElementById('album-id').value = album.id;
        document.getElementById('album-name').value = album.name;
        document.getElementById('album-description').value = album.description || '';
        document.getElementById('modal-title').textContent = 'Editar Álbum';
        document.getElementById('album-modal').classList.add('active');
      };
    }

    // Excluir
    if (deleteBtn) {
      deleteBtn.onclick = async () => {
        if (!confirm('Tem certeza que deseja excluir este álbum e todas as fotos?')) return;
        await supabaseClient.from('photos').delete().eq('album_id', albumId);
        await supabaseClient.from('albums').delete().eq('id', albumId);
        window.location.href = 'albums.html';
      };
    }

    // Fotos
    const { data: photos } = await supabaseClient
      .from('photos')
      .select('*')
      .eq('album_id', albumId)
      .order('created_at', { ascending: false });

    if (!photos || photos.length === 0) {
      photosGrid.innerHTML = `
        <div class="empty-state full-width">
          <p>Este álbum ainda está vazio.</p>
          <button class="btn btn-primary" onclick="document.getElementById('upload-input').click()">Adicionar fotos</button>
        </div>
      `;
      return;
    }

    // Verificar favoritos do usuário
    const user = await getCurrentUser();
    const { data: favorites } = await supabaseClient
      .from('favorites')
      .select('photo_id')
      .eq('user_id', user.id);

    const favIds = new Set((favorites || []).map(f => f.photo_id));

    photosGrid.innerHTML = photos.map((photo, index) => `
      <div class="photo-card fade-in">
        <img src="${getPublicUrl(photo.storage_path)}" alt="${photo.caption || ''}" 
             onclick="openLightbox(${index})" loading="lazy">
        <div class="photo-actions">
          <button class="fav-btn ${favIds.has(photo.id) ? 'favorited' : ''}" 
                  onclick="event.stopPropagation(); toggleFavorite('${photo.id}', this)">
            ${favIds.has(photo.id) ? '♥' : '♡'}
          </button>
          <button class="delete-photo-btn" onclick="event.stopPropagation(); deletePhoto('${photo.id}', '${photo.storage_path}')">
            🗑
          </button>
        </div>
      </div>
    `).join('');

    // Guardar fotos para lightbox
    window.currentAlbumPhotos = photos;

  } catch (err) {
    console.error(err);
  }
}

async function deletePhoto(photoId, path) {
  if (!confirm('Excluir esta fotografia?')) return;
  try {
    await supabaseClient.storage.from('photos').remove([path]);
    await supabaseClient.from('photos').delete().eq('id', photoId);
    await supabaseClient.from('favorites').delete().eq('photo_id', photoId);
    // Recarregar
    const params = new URLSearchParams(window.location.search);
    loadAlbum(params.get('id'));
  } catch (err) {
    console.error(err);
    alert('Erro ao excluir.');
  }
}

// Lightbox simples
let currentLightboxIndex = 0;

function openLightbox(index) {
  currentLightboxIndex = index;
  const photos = window.currentAlbumPhotos || [];
  if (!photos.length) return;

  const modal = document.getElementById('photo-modal');
  const img = document.getElementById('modal-image');
  const caption = document.getElementById('modal-caption');

  if (modal && img) {
    img.src = getPublicUrl(photos[index].storage_path);
    if (caption) caption.textContent = photos[index].caption || formatDate(photos[index].created_at);
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }
}

function navigateLightbox(dir) {
  const photos = window.currentAlbumPhotos || [];
  if (!photos.length) return;
  currentLightboxIndex = (currentLightboxIndex + dir + photos.length) % photos.length;
  openLightbox(currentLightboxIndex);
}

window.deletePhoto = deletePhoto;
window.openLightbox = openLightbox;
window.navigateLightbox = navigateLightbox;
window.loadAlbums = loadAlbums;
