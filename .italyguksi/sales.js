export const lunchKeys = ['lunchSales', 'lunchTables', 'lunchGuests'];

export async function requestSales(path, body, method = body ? 'PUT' : 'GET') {
  const response = await fetch('/italyguksi/sales/' + path, {
    method,
    ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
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

// Start a clipboard gesture now, but only supply text after the server accepts the record.
export function prepareSavedCopy() {
  if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
    return text => text ? copyText(text) : Promise.resolve(false);
  }
  let settle;
  const content = new Promise((resolve, reject) => {
    settle = text => text ? resolve(new Blob([text], { type: 'text/plain' })) : reject(new Error('Save cancelled'));
  });
  content.catch(() => {});
  let writing;
  try {
    writing = navigator.clipboard.write([new ClipboardItem({ 'text/plain': content })]).then(() => true, () => false);
  } catch {
    writing = Promise.resolve(false);
  }
  return async text => {
    settle(text);
    return await writing || (text ? copyText(text) : false);
  };
}
