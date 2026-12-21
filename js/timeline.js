// Linha do Tempo - Nossa História (Storage privado)

document.addEventListener('DOMContentLoaded', async () => {
  const session = await checkAuth();
  if (!session) {
    window.location.href = 'login.html';
    return;
  }

  if (document.getElementById('timeline-list')) await loadTimeline();

  const addBtn = document.getElementById('add-timeline-btn');
  const timelineModal = document.getElementById('timeline-modal');
  const timelineForm = document.getElementById('timeline-form');
  const closeBtn = document.getElementById('close-timeline-modal');

  if (addBtn && timelineModal) {
    addBtn.addEventListener('click', () => {
      document.getElementById('timeline-id').value = '';
      document.getElementById('timeline-title').value = '';
      document.getElementById('timeline-description').value = '';
      document.getElementById('timeline-date').value = '';
      document.getElementById('timeline-modal-title').textContent = 'Novo Momento';
      timelineModal.classList.add('active');
    });
  }

  if (closeBtn && timelineModal) {
    closeBtn.addEventListener('click', () => timelineModal.classList.remove('active'));
  }

  if (timelineForm) {
    timelineForm.addEventListener('submit', async e => {
      e.preventDefault();

      const id = document.getElementById('timeline-id').value;
      const title = document.getElementById('timeline-title').value.trim();
      const description = document.getElementById('timeline-description').value.trim();
      const eventDate = document.getElementById('timeline-date').value;
      const photoInput = document.getElementById('timeline-photo');

      if (!title || !eventDate) return;

      const user = await getCurrentUser();
      if (!user) return;

      try {
        let photoPath = null;

        if (photoInput?.files?.length) {
          const file = photoInput.files[0];
          const ext = file.name.split('.').pop();
          photoPath = `timeline/${Date.now()}-${crypto.randomUUID()}.${ext}`;

          const { error: uploadError } = await supabaseClient.storage
            .from('photos')
            .upload(photoPath, file, { upsert: false });

          if (uploadError) throw uploadError;
        }

        const payload = {
          title,
          description,
          event_date: eventDate,
          created_by: user.id
        };
        if (photoPath) payload.photo_path = photoPath;

        const result = id
          ? await supabaseClient.from('timeline').update(payload).eq('id', id)
          : await supabaseClient.from('timeline').insert(payload);

        if (result.error) throw result.error;

        timelineModal.classList.remove('active');
        await loadTimeline();
      } catch (err) {
        console.error('Erro ao salvar momento:', err);
        alert('Erro ao salvar momento: ' + err.message);
      }
    });
  }
});

async function loadTimeline() {
  const list = document.getElementById('timeline-list');
  if (!list) return;

  list.innerHTML = '<div class="loading-spinner"></div>';

  try {
    const { data: events, error } = await supabaseClient
      .from('timeline')
      .select('*')
      .order('event_date', { ascending: true });

    if (error) throw error;

    if (!events?.length) {
      list.innerHTML = `
        <div class="empty-state full-width">
          <p>Nossa história ainda está em branco. Adicione o primeiro momento!</p>
        </div>`;
      return;
    }

    const items = await Promise.all(events.map(async (event, i) => {
      const imageUrl = event.photo_path
        ? await getPrivatePhotoUrl(event.photo_path)
        : '';

      return `
        <div class="timeline-item fade-in" style="animation-delay:${i * 0.1}s">
          <div class="timeline-marker"></div>
          <div class="timeline-content">
            <span class="timeline-date">${formatDate(event.event_date)}</span>
            <h3>${escapeTimelineHtml(event.title)}</h3>
            <p>${escapeTimelineHtml(event.description || '')}</p>
            ${imageUrl ? `
              <div class="timeline-photo">
                <img src="${imageUrl}" alt="${escapeTimelineHtml(event.title)}"
                     onclick="openPhotoModal(null, '${String(event.photo_path).replace(/'/g, "\\'")}')">
              </div>` : ''}
            <div class="timeline-actions">
              <button onclick="editTimeline('${event.id}')">Editar</button>
              <button class="danger" onclick="deleteTimeline('${event.id}')">Excluir</button>
            </div>
          </div>
        </div>`;
    }));

    list.innerHTML = items.join('');
  } catch (err) {
    console.error('Erro ao carregar linha do tempo:', err);
    list.innerHTML = '<p class="error">Erro ao carregar a linha do tempo.</p>';
  }
}

function escapeTimelineHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
  })[char]);
}

async function editTimeline(id) {
  const { data: event, error } = await supabaseClient
    .from('timeline').select('*').eq('id', id).single();

  if (error || !event) {
    alert('Não foi possível abrir este momento.');
    return;
  }

  document.getElementById('timeline-id').value = event.id;
  document.getElementById('timeline-title').value = event.title;
  document.getElementById('timeline-description').value = event.description || '';
  document.getElementById('timeline-date').value = event.event_date;
  document.getElementById('timeline-modal-title').textContent = 'Editar Momento';
  document.getElementById('timeline-modal').classList.add('active');
}

async function deleteTimeline(id) {
  if (!confirm('Excluir este momento da nossa história?')) return;

  const { error } = await supabaseClient.from('timeline').delete().eq('id', id);
  if (error) {
    console.error(error);
    alert('Não foi possível excluir este momento.');
    return;
  }
  await loadTimeline();
}

window.loadTimeline = loadTimeline;
window.editTimeline = editTimeline;
window.deleteTimeline = deleteTimeline;
