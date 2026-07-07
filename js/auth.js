/* ============================================================
   SWADAQTA POS — auth.js
   Login, session (current user), logout, and password change.
   ============================================================ */

const Auth = {
  currentUser: null, // { username, role, name }

  /* Restore session (if any) from localStorage on app boot */
  restoreSession() {
    const session = DB.get(DB_KEYS.session);
    if (session) this.currentUser = session;
    return this.currentUser;
  },

  /* Attempt to log in. Returns { ok, message } */
  async login(username, password, role) {
    const users = DB.get(DB_KEYS.users, []);
    const user = users.find(
      (u) => u.username.toLowerCase() === username.trim().toLowerCase()
    );

    if (!user) return { ok: false, message: "Account not found." };
    if (user.role !== role)
      return { ok: false, message: `That account is registered as ${cap(user.role)}, not ${cap(role)}.` };

    const hash = await sha256(password);
    if (hash !== user.passwordHash)
      return { ok: false, message: "Incorrect password." };

    this.currentUser = { username: user.username, role: user.role, name: user.name };
    DB.set(DB_KEYS.session, this.currentUser);
    return { ok: true, message: "Welcome back!" };
  },

  logout() {
    this.currentUser = null;
    DB.remove(DB_KEYS.session);
  },

  /* Change the currently-logged-in user's password */
  async changePassword(oldPassword, newPassword) {
    if (!this.currentUser) return { ok: false, message: "Not logged in." };
    const users = DB.get(DB_KEYS.users, []);
    const idx = users.findIndex((u) => u.username === this.currentUser.username);
    if (idx === -1) return { ok: false, message: "User not found." };

    const oldHash = await sha256(oldPassword);
    if (oldHash !== users[idx].passwordHash)
      return { ok: false, message: "Current password is incorrect." };

    if (!newPassword || newPassword.length < 6)
      return { ok: false, message: "New password must be at least 6 characters." };

    users[idx].passwordHash = await sha256(newPassword);
    DB.set(DB_KEYS.users, users);
    return { ok: true, message: "Password updated successfully." };
  },

  hasRole(...roles) {
    return this.currentUser && roles.includes(this.currentUser.role);
  },
};

function cap(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
