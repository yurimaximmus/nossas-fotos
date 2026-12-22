
/* ==========================================
   NOSSO ÁLBUM ❤️
   Gerenciamento completo de álbuns e fotos
   ========================================== */

// Configurações
const PHOTO_BUCKET = 'photos';
const REQUEST_TIMEOUT = 15000;

let currentLightboxIndex = 0;
window.currentAlbumPhotos = [];

// ==========================================
// FUNÇÕES AUXILIARES
// ==========================================

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[char]);
}

function withTimeout(promise, ms = REQUEST_TIMEOUT) {
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error('Tempo limite de conexão excedido.'));
      }, ms);
    })
  ]);
}

// Gerar URL temporária para bucket privado
async function getAlbumPhotoUrl(path) {
  if (!path) return '';

  const { data, error } = await withTimeout(
    supabaseClient.storage
      .from(PHOTO_BUCKET)
      .createSignedUrl(path, 3600)
  );

  if (error) throw error;

  return data.signedUrl;
}

// ==========================================
// INICIALIZAÇÃO
// ==========================================

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const session = await withTimeout(checkAuth());

    if (!session) {
      window.location.href = 'login.html';
      return;
    }

    // Página de álbuns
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

    // Modal de criação
    const createBtn = document.getElementById('create-album-btn');
    const albumModal = document.getElementById('album-modal');
    const albumForm = document.getElementById('album-form');
    const closeBtn = document.getElementById('close-album-modal');

    if (createBtn && albumModal) {
      createBtn.addEventListener('click', () => {
        document.getElementById('album-id').value = '';
        document.getElementById('album-name').value = '';
        document.getElementById('album-description').value = '';

        document.getElementById('modal-title').textContent =
          'Novo Álbum';

        albumModal.classList.add('active');
      });
    }

    if (closeBtn && albumModal) {
      closeBtn.addEventListener('click', () => {
        albumModal.classList.remove('active');
      });
    }

    if (albumForm) {
      albumForm.addEventListener('submit', saveAlbum);
    }

  } catch (error) {
    console.error('Erro na inicialização:', error);
  }
});

// ==========================================
// CRIAR / EDITAR ÁLBUM
// ==========================================

async function saveAlbum(event) {
  event.preventDefault();

  const id = document.getElementById('album-id').value;
  const name = document.getElementById('album-name').value.trim();
  const description = document.getElementById('album-description').value.trim();

  if (!name) {
    alert('Digite o nome do álbum.');
    return;
  }

  const button = event.submitter;

  if (button) button.disabled = true;

  try {
    const user = await getCurrentUser();

    if (!user) throw new Error('Sessão expirada.');

    let result;

    if (id) {
      result = await withTimeout(
        supabaseClient
          .from('albums')
          .update({
            name,
            description,
            updated_at: new Date().toISOString()
          })
          .eq('id', id)
      );
    } else {
      result = await withTimeout(
        supabaseClient
          .from('albums')
          .insert({
            name,
            description,
            created_by: user.id
          })
      );
    }

    if (result.error) throw result.error;

    document.getElementById('album-modal')
      .classList.remove('active');

    if (document.getElementById('albums-grid')) {
      await loadAlbums();
    } else {
      const params = new URLSearchParams(window.location.search);
      await loadAlbum(params.get('id'));
    }

  } catch (error) {
    console.error('Erro ao salvar álbum:', error);
    alert('Não foi possível salvar o álbum: ' + error.message);

  } finally {
    if (button) button.disabled = false;
  }
}

// ==========================================
// CARREGAR TODOS OS ÁLBUNS
// ==========================================

async function loadAlbums() {
  const grid = document.getElementById('albums-grid');

  if (!grid) return;

  grid.innerHTML = '<div class="loading-spinner"></div>';

  try {
    // Buscar álbuns
    const { data: albums, error } = await withTimeout(
      supabaseClient
        .from('albums')
        .select('*')
        .order('created_at', { ascending: true })
    );

    if (error) throw error;

    if (!albums || albums.length === 0) {
      grid.innerHTML = `
        <div class="empty-state full-width">
          <p>Nenhum álbum ainda. Crie o primeiro!</p>
        </div>
      `;
      return;
    }

    // Buscar fotos separadamente
    const { data: photos, error: photoError } = await withTimeout(
      supabaseClient
        .from('photos')
        .select('album_id, storage_path, created_at')
        .order('created_at', { ascending: false })
    );

    if (photoError) throw photoError;

    const counts = {};
    const coverSlides = {};

    (photos || []).forEach(photo => {
      counts[photo.album_id] = (counts[photo.album_id] || 0) + 1;
      if (!coverSlides[photo.album_id]) coverSlides[photo.album_id] = [];
    });

    // Gerar URLs em paralelo, preservando a ordem das fotos retornada pelo banco.
    const photoUrls = await Promise.all((photos || []).map(async photo => {
      try {
        return {
          albumId: photo.album_id,
          url: await getAlbumPhotoUrl(photo.storage_path)
        };
      } catch (error) {
        console.error('Erro ao gerar URL da capa:', error);
        return null;
      }
    }));

    photoUrls.forEach(item => {
      if (item && coverSlides[item.albumId]) {
        coverSlides[item.albumId].push(item.url);
      }
    });

    // Evitar que temporizadores antigos continuem rodando ao atualizar a lista.
    if (window.albumCoverIntervals) {
      window.albumCoverIntervals.forEach(timer => clearInterval(timer));
    }
    window.albumCoverIntervals = [];

    // Criar cartões
    grid.innerHTML = albums.map(album => {
      const count = counts[album.id] || 0;

      return `
        <div class="album-card fade-in"
             data-album-id="${escapeHtml(album.id)}">

          <div class="album-cover">

            <img
              class="album-cover-image"
              data-cover-id="${escapeHtml(album.id)}"
              src="${createPlaceholder()}"
              alt="${escapeHtml(album.name)}"
              loading="lazy"
            >

            <div class="album-overlay">
              <span class="photo-count">
                ${count} ${count === 1 ? 'foto' : 'fotos'}
              </span>
            </div>

          </div>

          <div class="album-info">
            <h3>${escapeHtml(album.name)}</h3>
            <p>${escapeHtml(album.description || '')}</p>
          </div>

        </div>
      `;
    }).join('');

    // Abrir álbum ao clicar
    grid.querySelectorAll('.album-card').forEach(card => {
      card.addEventListener('click', () => {
        const id = card.dataset.albumId;
        window.location.href = `album.html?id=${encodeURIComponent(id)}`;
      });
    });

    // Carregar a primeira foto e alternar a capa a cada 10 segundos.
    for (const album of albums) {
      const img = grid.querySelector(
        `[data-cover-id="${album.id}"]`
      );

      if (!img) continue;

      const slides = coverSlides[album.id] || [];

      // Se o álbum ainda não tem fotos, mantém a capa cadastrada, se existir.
      if (slides.length === 0) {
        if (album.cover_path) {
          try {
            img.src = await getAlbumPhotoUrl(album.cover_path);
          } catch (error) {
            console.error('Erro ao carregar capa cadastrada:', error);
          }
        }
        continue;
      }

      let currentIndex = 0;
      img.src = slides[currentIndex];

      if (slides.length > 1) {
        const timer = setInterval(() => {
          currentIndex = (currentIndex + 1) % slides.length;
          img.classList.add('album-cover-changing');

          window.setTimeout(() => {
            img.src = slides[currentIndex];
            img.classList.remove('album-cover-changing');
          }, 250);
        }, 10000);

        window.albumCoverIntervals.push(timer);
      }
    }

  } catch (error) {
    console.error('Erro ao carregar álbuns:', error);

    grid.innerHTML = `
      <div class="empty-state full-width">
        <p class="error">
          Erro ao carregar álbuns: ${escapeHtml(error.message)}
        </p>

        <button class="btn btn-primary" id="retry-albums">
          Tentar novamente
        </button>
      </div>
    `;

    document.getElementById('retry-albums')
      ?.addEventListener('click', loadAlbums);
  }
}

// ==========================================
// IMAGEM DE RESERVA
// ==========================================

function createPlaceholder() {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg"
         width="400" height="300">
      <rect width="100%" height="100%" fill="#F8E8E9"/>
      <text x="50%" y="50%"
            text-anchor="middle"
            dominant-baseline="middle"
            font-size="48">❤️</text>
    </svg>
  `;

  return 'data:image/svg+xml;charset=UTF-8,' +
    encodeURIComponent(svg);
}

// ==========================================
// CARREGAR ÁLBUM INDIVIDUAL
// ==========================================

async function loadAlbum(albumId) {
  const titleEl = document.getElementById('album-title');
  const descEl = document.getElementById('album-description');
  const photosGrid = document.getElementById('album-photos');

  if (!photosGrid || !albumId) return;

  photosGrid.innerHTML = '<div class="loading-spinner"></div>';

  try {
    const { data: album, error } = await withTimeout(
      supabaseClient
        .from('albums')
        .select('*')
        .eq('id', albumId)
        .single()
    );

    if (error) throw error;

    titleEl && (titleEl.textContent = album.name);
    descEl && (descEl.textContent = album.description || '');

    // Editar álbum
    const editBtn = document.getElementById('edit-album-btn');

    if (editBtn) {
      editBtn.onclick = () => {
        document.getElementById('album-id').value = album.id;
        document.getElementById('album-name').value = album.name;
        document.getElementById('album-description').value =
          album.description || '';

        document.getElementById('modal-title').textContent =
          'Editar Álbum';

        document.getElementById('album-modal')
          .classList.add('active');
      };
    }

    // Excluir álbum
    const deleteBtn = document.getElementById('delete-album-btn');

    if (deleteBtn) {
      deleteBtn.onclick = async () => {
        if (!confirm('Deseja excluir este álbum e todas as suas fotos?')) {
          return;
        }

        try {
          const { data: albumPhotos, error: fetchError } =
            await supabaseClient
              .from('photos')
              .select('storage_path')
              .eq('album_id', albumId);

          if (fetchError) throw fetchError;

          if (albumPhotos?.length) {
            const paths = albumPhotos.map(photo => photo.storage_path);

            const { error: storageError } =
              await supabaseClient.storage
                .from(PHOTO_BUCKET)
                .remove(paths);

            if (storageError) throw storageError;
          }

          const { error: deleteError } = await supabaseClient
            .from('albums')
            .delete()
            .eq('id', albumId);

          if (deleteError) throw deleteError;

          window.location.href = 'albums.html';

        } catch (error) {
          console.error(error);
          alert('Erro ao excluir álbum: ' + error.message);
        }
      };
    }

    // Buscar fotografias
    const { data: photos, error: photoError } = await withTimeout(
      supabaseClient
        .from('photos')
        .select('*')
        .eq('album_id', albumId)
        .order('created_at', { ascending: false })
    );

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
    const user = await getCurrentUser();

    const { data: favorites, error: favError } = await withTimeout(
      supabaseClient
        .from('favorites')
        .select('photo_id')
        .eq('user_id', user.id)
    );

    if (favError) throw favError;

    const favIds = new Set(
      (favorites || []).map(f => f.photo_id)
    );

    // Gerar URLs das fotos
    const preparedPhotos = await Promise.all(
      photos.map(async photo => {
        try {
          const url = await getAlbumPhotoUrl(photo.storage_path);

          return { ...photo, imageUrl: url };

        } catch (error) {
          console.error('Erro na imagem:', error);

          return { ...photo, imageUrl: createPlaceholder() };
        }
      })
    );

    window.currentAlbumPhotos = preparedPhotos;

    // Mostrar fotos
    photosGrid.innerHTML = preparedPhotos.map((photo, index) => `
      <div class="photo-card fade-in">

        <img
          src="${photo.imageUrl}"
          alt="${escapeHtml(photo.caption || 'Fotografia')}"
          loading="lazy"
          data-photo-index="${index}"
          class="album-photo-image"
        >

        <div class="photo-actions">

          <button
            class="fav-btn ${favIds.has(photo.id) ? 'favorited' : ''}"
            data-favorite-id="${escapeHtml(photo.id)}"
            title="Favoritar"
          >
            ${favIds.has(photo.id) ? '♥' : '♡'}
          </button>

          <button
            class="delete-photo-btn"
            data-delete-id="${escapeHtml(photo.id)}"
            title="Excluir fotografia"
          >
            🗑
          </button>

        </div>
      </div>
    `).join('');

    // Eventos das imagens
    photosGrid.querySelectorAll('.album-photo-image')
      .forEach(img => {
        img.addEventListener('click', () => {
          openLightbox(Number(img.dataset.photoIndex));
        });
      });

    // Eventos dos favoritos
    photosGrid.querySelectorAll('[data-favorite-id]')
      .forEach(button => {
        button.addEventListener('click', async event => {
          event.stopPropagation();

          await toggleFavorite(
            button.dataset.favoriteId,
            button
          );
        });
      });

    // Eventos de exclusão
    photosGrid.querySelectorAll('[data-delete-id]')
      .forEach(button => {
        button.addEventListener('click', async event => {
          event.stopPropagation();

          const photo = preparedPhotos.find(
            p => p.id === button.dataset.deleteId
          );

          if (photo) {
            await deletePhoto(photo.id, photo.storage_path);
          }
        });
      });

  } catch (error) {
    console.error('Erro ao carregar álbum:', error);

    photosGrid.innerHTML = `
      <div class="empty-state full-width">
        <p class="error">
          Erro ao carregar fotografias: ${escapeHtml(error.message)}
        </p>

        <button class="btn btn-primary"
          onclick="loadAlbum('${escapeHtml(albumId)}')">
          Tentar novamente
        </button>
      </div>
    `;
  }
}

// ==========================================
// FAVORITOS
// ==========================================

async function toggleFavorite(photoId, button) {
  try {
    const user = await getCurrentUser();

    if (!user) throw new Error('Usuário não autenticado.');

    const isFavorite = button.classList.contains('favorited');

    if (isFavorite) {
      const { error } = await supabaseClient
        .from('favorites')
        .delete()
        .eq('photo_id', photoId)
        .eq('user_id', user.id);

      if (error) throw error;

      button.classList.remove('favorited');
      button.textContent = '♡';

    } else {
      const { error } = await supabaseClient
        .from('favorites')
        .insert({
          photo_id: photoId,
          user_id: user.id
        });

      if (error) throw error;

      button.classList.add('favorited');
      button.textContent = '♥';
    }

  } catch (error) {
    console.error('Erro nos favoritos:', error);
    alert('Não foi possível atualizar o favorito.');
  }
}

// ==========================================
// EXCLUIR FOTOGRAFIA
// ==========================================

async function deletePhoto(photoId, path) {
  if (!confirm('Deseja excluir esta fotografia?')) return;

  try {
    const { error: storageError } =
      await supabaseClient.storage
        .from(PHOTO_BUCKET)
        .remove([path]);

    if (storageError) throw storageError;

    const { error: photoError } = await supabaseClient
      .from('photos')
      .delete()
      .eq('id', photoId);

    if (photoError) throw photoError;

    const { error: favoriteError } = await supabaseClient
      .from('favorites')
      .delete()
      .eq('photo_id', photoId);

    if (favoriteError) throw favoriteError;

    const params = new URLSearchParams(window.location.search);
    await loadAlbum(params.get('id'));

  } catch (error) {
    console.error('Erro ao excluir foto:', error);
    alert('Erro ao excluir fotografia: ' + error.message);
  }
}

// ==========================================
// LIGHTBOX
// ==========================================

function openLightbox(index) {
  const photos = window.currentAlbumPhotos || [];

  if (!photos.length || !photos[index]) return;

  currentLightboxIndex = index;

  const modal = document.getElementById('photo-modal');
  const img = document.getElementById('modal-image');
  const caption = document.getElementById('modal-caption');

  if (!modal || !img) return;

  img.src = photos[index].imageUrl;

  if (caption) {
    caption.textContent =
      photos[index].caption || formatDate(photos[index].created_at);
  }

  modal.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function navigateLightbox(direction) {
  const photos = window.currentAlbumPhotos || [];

  if (!photos.length) return;

  currentLightboxIndex =
    (currentLightboxIndex + direction + photos.length) % photos.length;

  openLightbox(currentLightboxIndex);
}

function closePhotoModal() {
  const modal = document.getElementById('photo-modal');

  if (modal) {
    modal.classList.remove('active');
  }

  document.body.style.overflow = '';
}

// ==========================================
// DATA
// ==========================================

function formatDate(date) {
  if (!date) return '';

  return new Date(date).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });
}

// ==========================================
// EXPORTAR FUNÇÕES
// ==========================================

window.loadAlbums = loadAlbums;
window.loadAlbum = loadAlbum;
window.deletePhoto = deletePhoto;
window.toggleFavorite = toggleFavorite;
window.openLightbox = openLightbox;
window.navigateLightbox = navigateLightbox;
window.closePhotoModal = closePhotoModal;
window.saveAlbum = saveAlbum;
