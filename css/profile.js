// Perfil e fotografias favoritas
document.addEventListener('DOMContentLoaded', async () => {
  const grid = document.getElementById('favorites-grid');
  if (!grid) return;

  try {
    const user = await getCurrentUser();
    if (!user) return;

    const nameEl = document.getElementById('profile-name');
    const emailEl = document.getElementById('profile-email');
    const avatarEl = document.getElementById('profile-avatar');

    const isYmax = user.email?.toLowerCase() === 'ymaximmus10@gmail.com';
    if (nameEl) nameEl.textContent = isYmax ? 'Ymax' : 'Amanda';
    if (avatarEl) avatarEl.textContent = isYmax ? '💙' : '💗';
    if (emailEl) emailEl.textContent = user.email || '';

    grid.innerHTML = '<div class="loading-spinner"></div>';

    const { data: favs, error } = await supabaseClient
      .from('favorites')
      .select('photo_id, photos(*)')
      .eq('user_id', user.id);

    if (error) throw error;

    const validFavorites = (favs || []).filter(f => f.photos);
    if (!validFavorites.length) {
      grid.innerHTML = `
        <div class="empty-state full-width">
          <p>Nenhuma foto favorita ainda. Toque no ♡ nas fotos para marcar.</p>
        </div>`;
      return;
    }

    const cards = await Promise.all(validFavorites.map(async favorite => {
      const photo = favorite.photos;
      const imageUrl = await getPrivatePhotoUrl(photo.storage_path);
      if (!imageUrl) return '';

      const safePath = String(photo.storage_path).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      return `
        <div class="photo-card fade-in"
             onclick="openPhotoModal('${photo.id}', '${safePath}')">
          <img src="${imageUrl}" alt="${photo.caption || 'Foto favorita'}" loading="lazy">
        </div>`;
    }));

    grid.innerHTML = cards.filter(Boolean).join('') ||
      '<p class="error">Não foi possível carregar as imagens favoritas.</p>';

  } catch (err) {
    console.error('Erro ao carregar perfil/favoritos:', err);
    grid.innerHTML = '<p class="error">Erro ao carregar favoritos. Verifique o console.</p>';
  }
});
