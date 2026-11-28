const endpoint = '/italyguksi/order-workspace/';

export function createOrderSync({ date, legacy, imported, apply, canRefresh, showStatus }) {
  let jobs = Promise.resolve();
  let pending = 0;
  let migration = legacy;

  async function request(day, body) {
    const response = await fetch(endpoint + day, body && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      keepalive: body.action === 'draft',
    });
    if (response.status === 401) {
      location.assign('/italyguksi/');
      throw new Error('Session expired');
    }
    if (!response.ok && response.status !== 409) throw new Error('Order workspace request failed');
    const data = await response.json();
    return { ...data, status: response.status };
  }

  function enqueue(job) {
    pending += 1;
    const next = jobs.then(job).finally(() => { pending -= 1; });
    jobs = next.catch(() => {});
    return next;
  }

  function refresh(force = false) {
    if (!force && (pending || !canRefresh())) return;
    const day = date();
    return enqueue(async () => {
      try {
        if (migration) {
          const data = await request(day, { action: 'import', ...migration });
          migration = null;
          imported();
          apply(day, data.workspace);
        } else {
          const data = await request(day);
          if (force || (pending === 1 && canRefresh())) apply(day, data);
        }
        showStatus('ready');
      } catch {
        showStatus('read-error');
      }
    });
  }

  function change(day, body) {
    return enqueue(async () => {
      try {
        const data = await request(day, body);
        if (body.action !== 'draft' || data.status === 409) apply(day, data.workspace);
        showStatus('ready');
        return data;
      } catch {
        showStatus('write-error');
        return null;
      }
    });
  }

  return { refresh, change };
}
