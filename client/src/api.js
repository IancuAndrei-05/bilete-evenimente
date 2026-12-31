export async function get(path, signal) {
  const response = await fetch(`/api/v1${path}`, { signal }).catch(() => null);
  const body = await response?.json().catch(() => null);
  if (!response?.ok) throw new Error(body?.error?.message ?? 'Serverul nu raspunde. Incearca din nou.');
  return body;
}
