
// ============================================
// NOSSO ÁLBUM ❤️
// Funções principais
// Compatível com Supabase Storage PRIVADO
// ============================================

document.addEventListener('DOMContentLoaded', async () => {

  // Verificar se a inicialização do Supabase terminou corretamente.
  if (!window.supabaseClient || typeof window.checkAuth !== 'function') {
    console.error('Supabase indisponível: confira js/supabase.js e a conexão com o CDN.');
    const recentPhotos = document.getElementById('recent-photos');
    if (recentPhotos) {
      recentPhotos.innerHTML = '<p class="error">Não foi possível conectar ao serviço de fotografias. Atualize a página em instantes.</p>';
    }
    return;
  }

  // Verificar autenticação
  if (!window.location.pathname.includes('login.html')) {
    const session = await window.checkAuth();

    if (!session) {
      window.location.href = 'login.html';
      return;
    }

    const userNameEl = document.getElementById('user-name');

    if (userNameEl) {
      userNameEl.textContent =
        session.user.email?.toLowerCase() === 'ymaximmus10@gmail.com'
          ? 'Ymax'
          : 'Amanda';
    }
  }

  // Tema claro e escuro
  const themeToggle = document.getElementById('theme-toggle');

  if (themeToggle) {
    const savedTheme = localStorage.getItem('theme') || 'light';

    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);

    themeToggle.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      const next = current === 'light' ? 'dark' : 'light';

      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('theme', next);

      updateThemeIcon(next);
    });
  }

  function updateThemeIcon(theme) {
    const icon = document.querySelector('#theme-toggle .icon');

    if (icon) {
      icon.textContent = theme === 'light' ? '🌙' : '☀️';
    }
  }

  // Menu mobile
  const menuToggle = document.getElementById('menu-toggle');
  const navLinks = document.getElementById('nav-links');

  if (menuToggle && navLinks) {
    menuToggle.addEventListener('click', () => {
      navLinks.classList.toggle('active');
      menuToggle.classList.toggle('active');
    });
  }

  // Contador de dias juntos desde 08/07/2023.
  // Calcula pela data do calendário local: não aumenta em visitas repetidas
  // no mesmo dia e atualiza automaticamente quando começa um novo dia.
  const daysEl = document.getElementById('days-together');

  if (daysEl) {
    const startDate = new Date(2023, 6, 8);
    const today = new Date();
    const startUtc = Date.UTC(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
    const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    const diffDays = Math.max(0, Math.floor((todayUtc - startUtc) / 86400000));

    daysEl.textContent = diffDays.toLocaleString('pt-BR');
  }

  // Foto principal: usa a foto mais recente do álbum reservado para isso.
  if (document.getElementById('main-photo-image')) {
    await loadMainPhoto();
  }

  // Fotografias recentes
  if (document.getElementById('recent-photos')) {
    await loadRecentPhotos();
  }

  // Animações
  document.querySelectorAll('.fade-in').forEach((el, i) => {
    el.style.animationDelay = `${i * 0.1}s`;
  });

});


// ============================================
// FOTO PRINCIPAL DO CASAL
// O álbum é criado automaticamente na primeira visita.
// A foto mais recente desse álbum aparece na página inicial.
// ============================================

const MAIN_PHOTO_ALBUM_NAME = 'Nossa foto principal ❤️';

async function getOrCreateMainPhotoAlbum() {
  const client = window.supabaseClient;

  const { data: existingAlbums, error: searchError } = await client
    .from('albums')
    .select('id')
    .eq('name', MAIN_PHOTO_ALBUM_NAME)
    .limit(1);

  if (searchError) throw searchError;
  if (existingAlbums?.length) return existingAlbums[0].id;

  const user = await window.getCurrentUser();
  if (!user) throw new Error('Faça login para acessar o álbum principal.');

  const { data: createdAlbum, error: createError } = await client
    .from('albums')
    .insert({
      name: MAIN_PHOTO_ALBUM_NAME,
      description: 'A foto especial que aparece na página inicial.',
      created_by: user.id
    })
    .select('id')
    .single();

  if (createError) throw createError;
  return createdAlbum.id;
}

async function loadMainPhoto() {
  const image = document.getElementById('main-photo-image');
  const link = document.getElementById('main-photo-link');
  if (!image) return;

  try {
    const albumId = await getOrCreateMainPhotoAlbum();
    if (link) link.href = `album.html?id=${encodeURIComponent(albumId)}`;

    const { data: photos, error } = await window.supabaseClient
      .from('photos')
      .select('storage_path, caption, created_at')
      .eq('album_id', albumId)
      .order('created_at', { ascending: false })
      .limit(1);

    if (error) throw error;

    const photo = photos?.[0];
    if (!photo) {
      image.alt = 'Adicione uma foto ao álbum Nossa foto principal';
      if (link) link.hidden = false;
      return;
    }

    const signedUrl = await window.getPrivatePhotoUrl(photo.storage_path);
    if (!signedUrl) throw new Error('Não foi possível gerar o endereço da foto.');

    image.src = signedUrl;
    image.alt = photo.caption || 'Nossa foto principal';
    image.classList.add('loaded');
    if (link) link.hidden = true;
  } catch (error) {
    console.error('Erro ao carregar a foto principal:', error);
    if (link) {
      link.hidden = false;
      link.textContent = 'Abrir álbum da foto principal';
    }
  }
}

// ============================================
// CARREGAR FOTOS RECENTES
// ============================================

async function loadRecentPhotos() {

  const container = document.getElementById('recent-photos');

  if (!container) return;

  container.innerHTML = '<div class="loading-spinner"></div>';

  try {

    const { data: photos, error } = await window.supabaseClient
      .from('photos')
      .select('*, albums(name)')
      .order('created_at', { ascending: false })
      .limit(6);

    if (error) throw error;

    if (!photos || photos.length === 0) {

      container.innerHTML = `
        <div class="empty-state full-width">
          <p>Ainda não há fotografias. Que tal adicionar a primeira?</p>
          <a href="albums.html" class="btn btn-primary">
            Ir para Álbuns
          </a>
        </div>
      `;

      return;
    }

    // Gerar URLs temporárias
    const photosWithUrls = await Promise.all(
      photos.map(async (photo) => ({
        ...photo,
        signedUrl: await window.getPrivatePhotoUrl(photo.storage_path)
      }))
    );

    const validPhotos = photosWithUrls.filter(photo => photo.signedUrl);

    if (validPhotos.length === 0) {
      container.innerHTML = `
        <p class="error">Não foi possível carregar as imagens.</p>
      `;
      return;
    }

    window.recentPhotos = validPhotos;

    container.innerHTML = validPhotos.map((photo, index) => `
      <div class="photo-card fade-in"
           onclick="openPhotoModal(${index})">

        <img
          src="${photo.signedUrl}"
          alt="${escapePhotoText(photo.caption || 'Foto')}"
          loading="lazy"
        >

        <div class="photo-overlay">
          <span>${formatDate(photo.created_at)}</span>
        </div>

      </div>
    `).join('');

  } catch (error) {

    console.error('Erro ao carregar fotos recentes:', error);

    container.innerHTML = `
      <p class="error">
        Não foi possível carregar as fotografias.
      </p>
    `;

  }
}


// ============================================
// ESCAPAR TEXTO
// ============================================

function escapePhotoText(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[char]);
}


// ============================================
// FORMATAR DATA
// ============================================

function formatDate(dateStr) {

  if (!dateStr) return '';

  const date = new Date(dateStr);

  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

}


// ============================================
// ABRIR FOTO RECENTE
// ============================================

function openPhotoModal(index) {

  const photo = window.recentPhotos?.[index];

  if (!photo) return;

  const modal = document.getElementById('photo-modal');
  const img = document.getElementById('modal-image');
  const caption = document.getElementById('modal-caption');

  if (!modal || !img) return;

  img.src = photo.signedUrl;

  if (caption) {
    caption.textContent =
      photo.caption || formatDate(photo.created_at);
  }

  modal.classList.add('active');
  document.body.style.overflow = 'hidden';

}


// ============================================
// FECHAR MODAL
// ============================================

function closePhotoModal() {

  const modal = document.getElementById('photo-modal');
  const img = document.getElementById('modal-image');

  if (modal) {
    modal.classList.remove('active');
  }

  if (img) {
    img.src = '';
  }

  document.body.style.overflow = '';

}


// ============================================
// FECHAR COM ESC
// ============================================

document.addEventListener('keydown', event => {

  if (event.key === 'Escape') {
    closePhotoModal();
  }

});


// ============================================
// FAVORITAR FOTOGRAFIA
// ============================================

async function toggleFavorite(photoId, btn) {

  const user = await window.getCurrentUser();

  if (!user) {
    window.location.href = 'login.html';
    return;
  }

  try {

    const { data: existing, error: searchError } =
      await supabaseClient
        .from('favorites')
        .select('id')
        .eq('photo_id', photoId)
        .eq('user_id', user.id)
        .maybeSingle();

    if (searchError) throw searchError;

    if (existing) {

      const { error } = await supabaseClient
        .from('favorites')
        .delete()
        .eq('id', existing.id);

      if (error) throw error;

      if (btn) {
        btn.classList.remove('favorited');
        btn.innerHTML = '♡';
      }

    } else {

      const { error } = await supabaseClient
        .from('favorites')
        .insert({
          photo_id: photoId,
          user_id: user.id
        });

      if (error) throw error;

      if (btn) {
        btn.classList.add('favorited');
        btn.innerHTML = '♥';
        btn.classList.add('heart-beat');

        setTimeout(() => {
          btn.classList.remove('heart-beat');
        }, 600);
      }

    }

  } catch (error) {

    console.error('Erro ao favoritar:', error);

    alert('Não foi possível atualizar o favorito.');

  }

}


// ============================================
// DISPONIBILIZAR FUNÇÕES GLOBALMENTE
// ============================================

window.getPrivatePhotoUrl = getPrivatePhotoUrl;
window.loadRecentPhotos = loadRecentPhotos;
window.loadMainPhoto = loadMainPhoto;
window.openPhotoModal = openPhotoModal;
window.closePhotoModal = closePhotoModal;
window.toggleFavorite = toggleFavorite;
window.formatDate = formatDate;

// ============================================
