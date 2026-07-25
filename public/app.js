const form = document.getElementById('account-form');
const loginForm = document.getElementById('login-form');
const statusMessage = document.getElementById('status-message');
const loginStatus = document.getElementById('login-status');
const userName = document.getElementById('user-name');
const userEmail = document.getElementById('user-email');
const locationInfo = document.getElementById('location-info');
const logoutBtn = document.getElementById('logout-btn');

function getLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocalização não suportada neste navegador.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy
        });
      },
      (error) => reject(error),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });
}

function saveUser(user) {
  localStorage.setItem('studioAuroraUser', JSON.stringify(user));
}

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('studioAuroraUser'));
  } catch (error) {
    return null;
  }
}

function renderUser(user) {
  if (userName) userName.textContent = user.name || 'Usuário';
  if (userEmail) userEmail.textContent = user.email || 'email@exemplo.com';
  if (locationInfo) {
    locationInfo.innerHTML = `
      <p><strong>Localização registrada:</strong></p>
      <p>Latitude: ${Number(user.latitude).toFixed(6)}</p>
      <p>Longitude: ${Number(user.longitude).toFixed(6)}</p>
      <p>Precisão: ${user.accuracy ? `${Math.round(user.accuracy)}m` : 'não informada'}</p>
    `;
  }
}

async function submitAccount(event) {
  event.preventDefault();

  const name = document.getElementById('name').value.trim();
  const email = document.getElementById('email').value.trim();

  statusMessage.textContent = 'Buscando sua localização...';

  try {
    const location = await getLocation();

    const response = await fetch('/api/account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, ...location })
    });

    const result = await response.json();

    if (result.success) {
      const user = { ...result.user, ...location };
      saveUser(user);
      statusMessage.textContent = result.message;
      renderUser(user);

      setTimeout(() => {
        window.location.href = '/home';
      }, 1000);
    } else {
      statusMessage.textContent = result.message;
    }
  } catch (error) {
    console.error(error);
    statusMessage.textContent = 'Não foi possível obter sua localização. Permita o acesso e tente novamente.';
  }
}

async function submitLogin(event) {
  event.preventDefault();

  const email = document.getElementById('login-email').value.trim();
  loginStatus.textContent = 'Entrando...';

  try {
    const response = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });

    const result = await response.json();

    if (result.success) {
      saveUser(result.user);
      loginStatus.textContent = result.message;
      setTimeout(() => {
        window.location.href = '/home';
      }, 800);
    } else {
      loginStatus.textContent = result.message;
    }
  } catch (error) {
    console.error(error);
    loginStatus.textContent = 'Erro ao entrar. Tente novamente.';
  }
}

function initHomePage() {
  const user = getStoredUser();

  if (!user) {
    window.location.href = '/';
    return;
  }

  renderUser(user);
}

if (form) {
  form.addEventListener('submit', submitAccount);
}

if (loginForm) {
  loginForm.addEventListener('submit', submitLogin);
}

if (logoutBtn) {
  logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('studioAuroraUser');
    window.location.href = '/';
  });
}

if (window.location.pathname === '/home') {
  initHomePage();
}
