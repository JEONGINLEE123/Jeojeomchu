export const lunchKeys = ['lunchSales', 'lunchTables', 'lunchGuests'];

export async function requestSales(path, body) {
  const response = await fetch('/italyguksi/sales/' + path, body && {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (response.status === 401) location.assign('/italyguksi/');
  if (!response.ok && response.status !== 409 && response.status !== 422) throw new Error('Sales request failed');
  return { status: response.status, record: await response.json() };
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
