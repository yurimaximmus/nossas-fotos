// Configuração do Supabase
const SUPABASE_URL = 'https://itjtrdojbpooplzsmciz.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_gkM_ofivorgBrlnvmsWAug__KacjVN3';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Somente estes dois e-mails são aceitos pela aplicação.
const AUTHORIZED_EMAILS = [
  'ymaximmus10@gmail.com',
  'amandinhadallan@gmail.com'
];

async function checkAuth() {
  const { data: { session }, error } = await supabaseClient.auth.getSession();

  if (error || !session) return null;

  const email = session.user.email?.toLowerCase();
  if (!AUTHORIZED_EMAILS.includes(email)) {
    await supabaseClient.auth.signOut();
    return null;
  }

  return session;
}

async function getCurrentUser() {
  const session = await checkAuth();
  return session ? session.user : null;
}

async function logout() {
  await supabaseClient.auth.signOut();
  window.location.href = 'login.html';
}

// O bucket "photos" é privado. Nunca use getPublicUrl() para ele.
// A URL assinada permite visualizar a foto sem tornar o bucket público.
async function getPrivatePhotoUrl(path) {
  if (!path) return '';

  const { data, error } = await supabaseClient
    .storage
    .from('photos')
    .createSignedUrl(path, 3600);

  if (error) {
    console.error('Erro ao gerar URL temporária da foto:', path, error);
    return '';
  }

  return data?.signedUrl || '';
}

window.supabaseClient = supabaseClient;
window.AUTHORIZED_EMAILS = AUTHORIZED_EMAILS;
window.checkAuth = checkAuth;
window.getCurrentUser = getCurrentUser;
window.logout = logout;
window.getPrivatePhotoUrl = getPrivatePhotoUrl;
// Configuração do Supabase
const SUPABASE_URL = 'https://itjtrdojbpooplzsmciz.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_gkM_ofivorgBrlnvmsWAug__KacjVN3';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Somente estes dois e-mails são aceitos pela aplicação.
const AUTHORIZED_EMAILS = [
  'ymaximmus10@gmail.com',
  'amandinhadallan@gmail.com'
];

async function checkAuth() {
  const { data: { session }, error } = await supabaseClient.auth.getSession();

  if (error || !session) return null;

  const email = session.user.email?.toLowerCase();
  if (!AUTHORIZED_EMAILS.includes(email)) {
    await supabaseClient.auth.signOut();
    return null;
  }

  return session;
}

async function getCurrentUser() {
  const session = await checkAuth();
  return session ? session.user : null;
}

async function logout() {
  await supabaseClient.auth.signOut();
  window.location.href = 'login.html';
}

// O bucket "photos" é privado. Nunca use getPublicUrl() para ele.
// A URL assinada permite visualizar a foto sem tornar o bucket público.
async function getPrivatePhotoUrl(path) {
  if (!path) return '';

  const { data, error } = await supabaseClient
    .storage
    .from('photos')
    .createSignedUrl(path, 3600);

  if (error) {
    console.error('Erro ao gerar URL temporária da foto:', path, error);
    return '';
  }

  return data?.signedUrl || '';
}

window.supabaseClient = supabaseClient;
window.AUTHORIZED_EMAILS = AUTHORIZED_EMAILS;
window.checkAuth = checkAuth;
window.getCurrentUser = getCurrentUser;
window.logout = logout;
window.getPrivatePhotoUrl = getPrivatePhotoUrl;
