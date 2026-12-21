// Funções principais e utilitários

document.addEventListener('DOMContentLoaded', async () => {
  // Proteção de rotas (exceto login)
  const isLoginPage = window.location.pathname.includes('login.html') || 
                      window.location.pathname.endsWith('/') && !document.getElementById('home-content');
  
  if (!window.location.pathname.includes('login.html')) {
    const session = await checkAuth();
    if (!session) {
      window.location.href = 'login.html';
      return;
    }
    
    // Atualizar nome do usuário no header se existir
    const user = session.user;
    const userNameEl = document.getElementById('user-name');
    if (userNameEl) {
      userNameEl.textContent = user.email === 'ymaximmus10@gmail.com' ? 'Ymax' : 'Amanda';
    }
  }

  // Toggle tema claro/escuro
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

  // Contador de dias juntos (data de início do relacionamento - ajuste se necessário)
  const startDate = new Date('2024-01-01'); // Altere para a data real do casal
  const daysEl = document.getElementById('days-together');
  if (daysEl) {
    const today = new Date();
    const diffTime = Math.abs(today - startDate);
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    daysEl.textContent = diffDays;
  }

  // Carregar últimas fotos na home
  if (document.getElementById('recent-photos')) {
    loadRecentPhotos();
  }

  // Animação de entrada
  document.querySelectorAll('.fade-in').forEach((el, i) => {
    el.style.animationDelay = `${i * 0.1}s`;
  });
});

// Carregar fotos recentes
async function loadRecentPhotos() {
  const container = document.getElementById('recent-photos');
  if (!container) return;

  try {
    const { data: photos, error } = await supabaseClient
      .from('photos')
      .select('*, albums(name)')
      .order('created_at', { ascending: false })
      .limit(6);

    if (error) throw error;

    if (!photos || photos.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p>Ainda não há fotografias. Que tal adicionar a primeira?</p>
          <a href="albums.html" class="btn btn-primary">Ir para Álbuns</a>
        </div>
      `;
      return;
    }

    container.innerHTML = photos.map(photo => `
      <div class="photo-card fade-in" onclick="openPhotoModal('${photo.id}', '${photo.storage_path}')">
        <img src="${getPublicUrl(photo.storage_path)}" alt="${photo.caption || 'Foto'}" loading="lazy">
        <div class="photo-overlay">
          <span>${formatDate(photo.created_at)}</span>
        </div>
      </div>
    `).join('');
  } catch (err) {
    console.error('Erro ao carregar fotos:', err);
    container.innerHTML = '<p class="error">Não foi possível carregar as fotos.</p>';
  }
}

// URL pública do Storage (com bucket privado usamos signed URL, mas para simplificar)
function getPublicUrl(path) {
  const { data } = supabaseClient.storage.from('photos').getPublicUrl(path);
  return data.publicUrl;
}

// Formatar data
function formatDate(dateStr) {
  const date = new Date(dateStr);
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
}

// Modal de foto
function openPhotoModal(photoId, path) {
  const modal = document.getElementById('photo-modal');
  const img = document.getElementById('modal-image');
  if (modal && img) {
    img.src = getPublicUrl(path);
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }
}

function closePhotoModal() {
  const modal = document.getElementById('photo-modal');
  if (modal) {
    modal.classList.remove('active');
    document.body.style.overflow = '';
  }
}

// Fechar modal com ESC
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closePhotoModal();
});

// Favoritar foto
async function toggleFavorite(photoId, btn) {
  const user = await getCurrentUser();
  if (!user) return;

  try {
    // Verificar se já é favorito
    const { data: existing } = await supabaseClient
      .from('favorites')
      .select('id')
      .eq('photo_id', photoId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (existing) {
      await supabaseClient.from('favorites').delete().eq('id', existing.id);
      btn.classList.remove('favorited');
      btn.innerHTML = '♡';
    } else {
      await supabaseClient.from('favorites').insert({
        photo_id: photoId,
        user_id: user.id
      });
      btn.classList.add('favorited');
      btn.innerHTML = '♥';
      // Animação de coração
      btn.classList.add('heart-beat');
      setTimeout(() => btn.classList.remove('heart-beat'), 600);
    }
  } catch (err) {
    console.error('Erro ao favoritar:', err);
  }
}

window.openPhotoModal = openPhotoModal;
window.closePhotoModal = closePhotoModal;
window.toggleFavorite = toggleFavorite;
window.getPublicUrl = getPublicUrl;
window.formatDate = formatDate;
