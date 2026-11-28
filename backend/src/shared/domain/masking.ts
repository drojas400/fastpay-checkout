/** "dewin.rojas@example.com" -> "d***s@example.com" */
export function maskEmail(email: string): string {
  const [user, domain] = email.split('@');
  if (!domain) return '***';
  return user.length <= 2
    ? `${user[0] ?? ''}***@${domain}`
    : `${user[0]}***${user[user.length - 1]}@${domain}`;
}

/** "3001234567" -> "******4567" */
export const maskPhone = (phone: string): string =>
  phone.length <= 4
    ? '****'
    : `${'*'.repeat(phone.length - 4)}${phone.slice(-4)}`;
