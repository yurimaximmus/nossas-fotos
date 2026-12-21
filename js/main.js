
// ============================================
// NOSSO ÁLBUM ❤️
// Funções principais
// Compatível com Supabase Storage PRIVADO
// ============================================

document.addEventListener('DOMContentLoaded', async () => {

  // Verificar autenticação
  if (!window.location.pathname.includes('login.html')) {
    const session = await checkAuth();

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

  // Contador de dias juntos
  const startDate = new Date('2024-01-01');
  const daysEl = document.getElementById('days-together');

  if (daysEl) {
    const today = new Date();
    const diffTime = Math.abs(today - startDate);
    const diffDays = Math.floor(diffTime / 86400000);

    daysEl.textContent = diffDays;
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
// GERAR URL TEMPORÁRIA DE FOTO PRIVADA
// ============================================

async function getPrivatePhotoUrl(path) {

  if (!path) return null;

  const { data, error } = await supabaseClient
    .storage
    .from('photos')
    .createSignedUrl(path, 3600);

  if (error) {
    console.error('Erro ao gerar URL da foto:', error);
    return null;
  }

  return data.signedUrl;
}


// ============================================
// CARREGAR FOTOS RECENTES
// ============================================

async function loadRecentPhotos() {

  const container = document.getElementById('recent-photos');

  if (!container) return;

  container.innerHTML = '<div class="loading-spinner"></div>';

  try {

    const { data: photos, error } = await supabaseClient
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
        signedUrl: await getPrivatePhotoUrl(photo.storage_path)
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

  const user = await getCurrentUser();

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
window.openPhotoModal = openPhotoModal;
window.closePhotoModal = closePhotoModal;
window.toggleFavorite = toggleFavorite;
window.formatDate = formatDate;

// ============================================
// NOSSO ÁLBUM ❤️
// Funções principais
// Compatível com Supabase Storage PRIVADO
// ============================================

document.addEventListener('DOMContentLoaded', async () => {

  // Verificar autenticação
  if (!window.location.pathname.includes('login.html')) {
    const session = await checkAuth();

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

  // Contador de dias juntos
  const startDate = new Date('2024-01-01');
  const daysEl = document.getElementById('days-together');

  if (daysEl) {
    const today = new Date();
    const diffTime = Math.abs(today - startDate);
    const diffDays = Math.floor(diffTime / 86400000);

    daysEl.textContent = diffDays;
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
// GERAR URL TEMPORÁRIA DE FOTO PRIVADA
// ============================================

async function getPrivatePhotoUrl(path) {

  if (!path) return null;

  const { data, error } = await supabaseClient
    .storage
    .from('photos')
    .createSignedUrl(path, 3600);

  if (error) {
    console.error('Erro ao gerar URL da foto:', error);
    return null;
  }

  return data.signedUrl;
}


// ============================================
// CARREGAR FOTOS RECENTES
// ============================================

async function loadRecentPhotos() {

  const container = document.getElementById('recent-photos');

  if (!container) return;

  container.innerHTML = '<div class="loading-spinner"></div>';

  try {

    const { data: photos, error } = await supabaseClient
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
        signedUrl: await getPrivatePhotoUrl(photo.storage_path)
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

  const user = await getCurrentUser();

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
window.openPhotoModal = openPhotoModal;
window.closePhotoModal = closePhotoModal;
window.toggleFavorite = toggleFavorite;
window.formatDate = formatDate;
v
