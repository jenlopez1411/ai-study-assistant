// ── Login ──────────────────────────────────────────────────
const btnLogin = document.getElementById('btn-login');
if (btnLogin) {
  btnLogin.addEventListener('click', async () => {
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    const errorEl = document.getElementById('login-error');

    errorEl.style.display = 'none';

    if (!email || !password) {
      errorEl.textContent = 'Please enter your email and password';
      errorEl.style.display = 'block';
      return;
    }

    btnLogin.textContent = 'Logging in...';
    btnLogin.disabled = true;

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      window.location.href = '/';

    } catch (err) {
      errorEl.textContent = err.message;
      errorEl.style.display = 'block';
      btnLogin.textContent = 'Log in';
      btnLogin.disabled = false;
    }
  });

  // Press Enter to login
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter') btnLogin.click();
  });
}

// ── Signup ─────────────────────────────────────────────────
const btnSignup = document.getElementById('btn-signup');
if (btnSignup) {
  btnSignup.addEventListener('click', async () => {
    const name = document.getElementById('signup-name').value.trim();
    const email = document.getElementById('signup-email').value.trim();
    const password = document.getElementById('signup-password').value;
    const confirm = document.getElementById('signup-confirm').value;
    const errorEl = document.getElementById('signup-error');

    errorEl.style.display = 'none';

    if (!name || !email || !password || !confirm) {
      errorEl.textContent = 'Please fill in all fields';
      errorEl.style.display = 'block';
      return;
    }

    if (password.length < 6) {
      errorEl.textContent = 'Password must be at least 6 characters';
      errorEl.style.display = 'block';
      return;
    }

    if (password !== confirm) {
      errorEl.textContent = 'Passwords do not match';
      errorEl.style.display = 'block';
      return;
    }

    btnSignup.textContent = 'Creating account...';
    btnSignup.disabled = true;

    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password })
      });

      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      window.location.href = '/';

    } catch (err) {
      errorEl.textContent = err.message;
      errorEl.style.display = 'block';
      btnSignup.textContent = 'Create account';
      btnSignup.disabled = false;
    }
  });

  // Press Enter to signup
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter') btnSignup.click();
  });
}