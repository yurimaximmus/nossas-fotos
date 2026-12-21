// Funções principais e utilitários do NOSSO ÁLBUM
document.addEventListener('DOMContentLoaded', async () => {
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

  // Tema claro/escuro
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
  const startDate = new Date('2024-01-01'); // Troque pela data real, se necessário.
  const daysEl = document.getElementById('days-together');
  if (daysEl) {
    const today = new Date();
    const diffDays = Math.floor((today - startDate) / 86400000);
    daysEl.textContent = Math.max(0, diffDays);
  }

  if (document.getElementById('recent-photos')) {
    await loadRecentPhotos();
  }

  document.querySelectorAll('.fade-in').forEach((el, i) => {
    el.style.animationDelay = `${i * 0.1}s`;
  });
});

function updateThemeIcon(theme) {
  const icon = document.querySelector('#theme-toggle .icon');
  if (icon) icon.textContent = theme === 'light' ? '🌙' : '☀️';
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
  })[char]);
}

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

    if (!photos?.length) {
      container.innerHTML = `
        <div class="empty-state">
          <p>Ainda não há fotografias. Que tal adicionar a primeira?</p>
          <a href="albums.html" class="btn btn-primary">Ir para Álbuns</a>
        </div>`;
      return;
    }

    const cards = await Promise.all(photos.map(async photo => {
      const imageUrl = await getPrivatePhotoUrl(photo.storage_path);
      if (!imageUrl) return '';

      return `
        <div class="photo-card fade-in"
             onclick="openPhotoModal('${photo.id}', '${escapeHtml(photo.storage_path)}')">
          <img src="${imageUrl}" alt="${escapeHtml(photo.caption || 'Foto')}" loading="lazy">
          <div class="photo-overlay">
            <span>${formatDate(photo.created_at)}</span>
          </div>
        </div>`;
    }));

    container.innerHTML = cards.filter(Boolean).join('') ||
      '<p class="error">Não foi possível gerar os links das fotografias. Verifique o Storage.</p>';
  } catch (err) {
    console.error('Erro ao carregar fotos recentes:', err);
    container.innerHTML = '<p class="error">Não foi possível carregar as fotos.</p>';
  }
}

function formatDate(dateStr) {
  const date = new Date(dateStr);
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit', month: 'short', year: 'numeric'
  });
}

async function openPhotoModal(photoId, path) {
  const modal = document.getElementById('photo-modal');
  const img = document.getElementById('modal-image');
  const caption = document.getElementById('modal-caption');
  if (!modal || !img || !path) return;

  img.removeAttribute('src');
  img.alt = 'Carregando fotografia...';

  const imageUrl = await getPrivatePhotoUrl(path);
  if (!imageUrl) {
    console.error('Não foi possível abrir a fotografia:', path);
    return;
  }

  img.src = imageUrl;
  img.alt = 'Fotografia';
  if (caption) caption.textContent = '';
  modal.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closePhotoModal() {
  const modal = document.getElementById('photo-modal');
  if (modal) {
    modal.classList.remove('active');
    document.body.style.overflow = '';
  }
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closePhotoModal();
});

async function toggleFavorite(photoId, btn) {
  const user = await getCurrentUser();
  if (!user) return;

  try {
    const { data: existing, error: findError } = await supabaseClient
      .from('favorites')
      .select('id')
      .eq('photo_id', photoId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (findError) throw findError;

    if (existing) {
      const { error } = await supabaseClient.from('favorites').delete().eq('id', existing.id);
      if (error) throw error;
      btn.classList.remove('favorited');
      btn.innerHTML = '♡';
    } else {
      const { error } = await supabaseClient.from('favorites').insert({
        photo_id: photoId,
        user_id: user.id
      });
      if (error) throw error;
      btn.classList.add('favorited');
      btn.innerHTML = '♥';
      btn.classList.add('heart-beat');
      setTimeout(() => btn.classList.remove('heart-beat'), 600);
    }
  } catch (err) {
    console.error('Erro ao favoritar:', err);
    alert('Não foi possível atualizar o favorito.');
  }
}

window.loadRecentPhotos = loadRecentPhotos;
window.openPhotoModal = openPhotoModal;
window.closePhotoModal = closePhotoModal;
window.toggleFavorite = toggleFavorite;
window.formatDate = formatDate;
