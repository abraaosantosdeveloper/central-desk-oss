// @ts-check
// Um objeto por área da API. As telas chamam daqui e nunca montam URLs.

class Resource {
  /** @param {import('./HttpClient.js').HttpClient} http */
  constructor(http) {
    this.http = http
  }
}

class AuthApi extends Resource {
  login(email, password) { return this.http.post('/auth/login', { email, password }) }
  completeLogin(code, trustThisBrowser) { return this.http.post('/auth/login/tfa', { code, trustThisBrowser }) }
  resendLoginCode() { return this.http.post('/auth/login/tfa/resend') }
  register(data) { return this.http.post('/auth/register', data) }
  verifyEmail(email, code) { return this.http.post('/auth/email/verify', { email, code }) }
  resendVerification(email) { return this.http.post('/auth/email/resend', { email }) }
  forgotPassword(email) { return this.http.post('/auth/password/forgot', { email }) }
  resetPassword(email, code, newPassword) { return this.http.post('/auth/password/reset', { email, code, newPassword }) }
  logout() { return this.http.post('/auth/logout') }
}

class AccountApi extends Resource {
  me() { return this.http.get('/users/me') }
  rename(fullName) { return this.http.put('/users/me', { fullName }) }
  changePassword(currentPassword, newPassword, code) { return this.http.patch('/users/me/password', code ? { currentPassword, newPassword, code } : { currentPassword, newPassword }) }
  sendPasswordCode() { return this.http.post('/users/me/password/code') }
  close(password) { return this.http.delete('/users/me', { password }) }
  twoFactor() { return this.http.get('/users/me/two-factor') }
  sendDisableCode() { return this.http.post('/users/me/two-factor/code') }
  enableTwoFactor() { return this.http.put('/users/me/two-factor', { enabled: true }) }
  disableTwoFactor(currentPassword, code) { return this.http.put('/users/me/two-factor', { enabled: false, currentPassword, code }) }
  trustedDevices() { return this.http.get('/users/me/trusted-devices') }
  removeDevice(id) { return this.http.delete(`/users/me/trusted-devices/${id}`) }
  removeAllDevices() { return this.http.delete('/users/me/trusted-devices') }
}

class CatalogApi extends Resource {
  departments() { return this.http.get('/departments') }
  categories() { return this.http.get('/categories') }
  priorities() { return this.http.get('/priorities') }
  createCategory(data) { return this.http.post('/categories', data) }
  updateCategory(id, data) { return this.http.patch(`/categories/${id}`, data) }
  removeCategory(id) { return this.http.delete(`/categories/${id}`) }
  categoryUsage() { return this.http.get('/categories/usage') }
}

class TicketApi extends Resource {
  /** @param {'mine' | 'queue' | 'assigned'} kind */
  list(kind, query = {}) { return this.http.get(`/tickets/${kind}`, query) }
  overview(query = {}) { return this.http.get('/tickets/overview', query) }
  overviewAssignees() { return this.http.get('/tickets/overview/assignees') }
  queueCount() { return this.http.get('/tickets/queue/count') }
  get(id) { return this.http.get(`/tickets/${id}`) }
  create(data) { return this.http.post('/tickets', data) }
  update(id, data) { return this.http.put(`/tickets/${id}`, data) }
  assign(id) { return this.http.patch(`/tickets/${id}/assign`) }
  close(id, resolution) { return this.http.patch(`/tickets/${id}/close`, { resolution }) }
  assignees() { return this.http.get('/tickets/assignees') }
  reassign(id, assigneeId) { return this.http.patch(`/tickets/${id}/reassign`, { assigneeId }) }
  reopen(id, reason) { return this.http.patch(`/tickets/${id}/reopen`, { reason }) }
  export() { return this.http.download('/tickets/export') }
  comments(id) { return this.http.get(`/tickets/${id}/comments`) }
  comment(id, content) { return this.http.post(`/tickets/${id}/comments`, { content }) }
  metrics(query = {}) { return this.http.get('/dashboard/metrics', query) }
}

class AdminApi extends Resource {
  users(query = {}) { return this.http.get('/users', query) }
  user(id) { return this.http.get(`/users/${id}`) }
  updateUser(id, data) { return this.http.put(`/users/${id}`, data) }
  deactivate(id) { return this.http.patch(`/users/${id}/deactivate`) }
  reactivate(id) { return this.http.patch(`/users/${id}/reactivate`) }
  anonymize(id) { return this.http.patch(`/users/${id}/anonymize`) }
  changePrivilege(id, level) { return this.http.put(`/users/${id}/privilege`, { level }) }
  resetPassword(id) { return this.http.put(`/users/${id}/password-reset`) }
  departmentRequests() { return this.http.get('/department-requests') }
  approve(id) { return this.http.patch(`/department-requests/${id}/approve`) }
  reject(id) { return this.http.patch(`/department-requests/${id}/reject`) }
}

export class Api {
  /** @param {import('./HttpClient.js').HttpClient} http */
  constructor(http) {
    this.auth = new AuthApi(http)
    this.account = new AccountApi(http)
    this.catalog = new CatalogApi(http)
    this.tickets = new TicketApi(http)
    this.admin = new AdminApi(http)
  }
}
