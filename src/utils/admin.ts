export function isAdminUser(user: { role?: string | null } | null | undefined): boolean {
  return String(user?.role || '').toUpperCase() === 'ADMIN'
}
