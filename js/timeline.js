// Linha do Tempo - Nossa História

document.addEventListener('DOMContentLoaded', async () => {
  const session = await checkAuth();
  if (!session) {
    window.location.href = 'login.html';
    return;
  }

  if (document.getElementById('timeline-list')) {
    loadTimeline();
  }

  const addBtn = document.getElementById('add-timeline-btn');
  const timelineModal = document.getElementById('timeline-modal');
  const timelineForm = document.getElementById('timeline-form');
  const closeBtn = document.getElementById('close-timeline-modal');

  if (addBtn) {
    addBtn.addEventListener('click', () => {
      document.getElementById('timeline-id').value = '';
      document.getElementById('timeline-title').value = '';
      document.getElementById('timeline-description').value = '';
      document.getElementById('timeline-date').value = '';
      document.getElementById('timeline-modal-title').textContent = 'Novo Momento';
      timelineModal.classList.add('active');
    });
  }

  if (closeBtn) {
    closeBtn.addEventListener('click', () => timelineModal.classList.remove('active'));
  }

  if (timelineForm) {
    timelineForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const id = document.getElementById('timeline-id').value;
      const title = document.getElementById('timeline-title').value.trim();
      const description = document.getElementById('timeline-description').value.trim();
      const eventDate = document.getElementById('timeline-date').value;
      const photoInput = document.getElementById('timeline-photo');

      if (!title || !eventDate) return;

      const user = await getCurrentUser();
      let photoPath = null;

      try {
        // Upload de foto se houver
        if (photoInput && photoInput.files.length > 0) {
          const file = photoInput.files[0];
          const ext = file.name.split('.').pop();
          const fileName = `timeline/${Date.now()}.${ext}`;
          
          const { error: upErr } = await supabaseClient.storage
            .from('photos')
            .upload(fileName, file);
          
          if (!upErr) photoPath = fileName;
        }

        const payload = {
          title,
          description,
          event_date: eventDate,
          photo_path: photoPath,
          created_by: user.id
        };

        if (id) {
          await supabaseClient.from('timeline').update(payload).eq('id', id);
        } else {
          await supabaseClient.from('timeline').insert(payload);
        }

        timelineModal.classList.remove('active');
        loadTimeline();
      } catch (err) {
        console.error(err);
        alert('Erro ao salvar momento.');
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

    if (!events || events.length === 0) {
      list.innerHTML = `
        <div class="empty-state full-width">
          <p>Nossa história ainda está em branco. Adicione o primeiro momento!</p>
        </div>
      `;
      return;
    }

    list.innerHTML = events.map((event, i) => `
      <div class="timeline-item fade-in" style="animation-delay: ${i * 0.1}s">
        <div class="timeline-marker"></div>
        <div class="timeline-content">
          <span class="timeline-date">${formatDate(event.event_date)}</span>
          <h3>${event.title}</h3>
          <p>${event.description || ''}</p>
          ${event.photo_path ? `
            <div class="timeline-photo">
              <img src="${getPublicUrl(event.photo_path)}" alt="${event.title}" 
                   onclick="openPhotoModal(null, '${event.photo_path}')">
            </div>
          ` : ''}
          <div class="timeline-actions">
            <button onclick="editTimeline('${event.id}')">Editar</button>
            <button class="danger" onclick="deleteTimeline('${event.id}')">Excluir</button>
          </div>
        </div>
      </div>
    `).join('');
  } catch (err) {
    console.error(err);
    list.innerHTML = '<p class="error">Erro ao carregar a linha do tempo.</p>';
  }
}

async function editTimeline(id) {
  const { data: event } = await supabaseClient
    .from('timeline')
    .select('*')
    .eq('id', id)
    .single();

  if (!event) return;

  document.getElementById('timeline-id').value = event.id;
  document.getElementById('timeline-title').value = event.title;
  document.getElementById('timeline-description').value = event.description || '';
  document.getElementById('timeline-date').value = event.event_date;
  document.getElementById('timeline-modal-title').textContent = 'Editar Momento';
  document.getElementById('timeline-modal').classList.add('active');
}

async function deleteTimeline(id) {
  if (!confirm('Excluir este momento da nossa história?')) return;
  await supabaseClient.from('timeline').delete().eq('id', id);
  loadTimeline();
}

window.editTimeline = editTimeline;
window.deleteTimeline = deleteTimeline;
