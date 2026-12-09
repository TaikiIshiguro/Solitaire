// モーダルダイアログ・トースト

let openCount = 0;

/**
 * @param {{title:string, content:string|Node, buttons:{label:string, value:any, primary?:boolean, danger?:boolean}[], dismissValue?:any, className?:string}} o
 * @returns {Promise<any>}
 */
export function modal({ title, content, buttons = [{ label: '閉じる', value: null, primary: true }], dismissValue = null, className = '' }) {
  return new Promise((resolve) => {
    const prevFocus = document.activeElement;
    const back = document.createElement('div');
    back.className = 'modal-back';
    const box = document.createElement('div');
    box.className = 'modal ' + className;
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    const h = document.createElement('h2');
    h.textContent = title;
    h.id = 'modal-title-' + ++openCount;
    box.setAttribute('aria-labelledby', h.id);
    const body = document.createElement('div');
    body.className = 'modal-body';
    if (typeof content === 'string') body.innerHTML = content;
    else if (content) body.appendChild(content);
    const foot = document.createElement('div');
    foot.className = 'modal-foot';
    let first = null;
    const close = (v) => {
      back.remove();
      document.removeEventListener('keydown', onKey);
      prevFocus?.focus?.();
      resolve(v);
    };
    for (const b of buttons) {
      const btn = document.createElement('button');
      btn.className = 'btn' + (b.primary ? ' primary' : '') + (b.danger ? ' danger' : '');
      btn.textContent = b.label;
      btn.addEventListener('click', () => close(typeof b.value === 'function' ? b.value() : b.value));
      foot.appendChild(btn);
      if (b.primary && !first) first = btn;
    }
    const onKey = (e) => {
      if (e.key === 'Escape') close(dismissValue);
    };
    document.addEventListener('keydown', onKey);
    back.addEventListener('pointerdown', (e) => {
      if (e.target === back) close(dismissValue);
    });
    box.append(h, body, foot);
    back.appendChild(box);
    document.body.appendChild(back);
    (first || foot.firstChild)?.focus();
  });
}

export async function confirmDialog(title, message, okLabel = 'OK', danger = false) {
  const v = await modal({
    title,
    content: `<p>${message}</p>`,
    buttons: [
      { label: 'キャンセル', value: false },
      { label: okLabel, value: true, primary: true, danger },
    ],
    dismissValue: false,
  });
  return v === true;
}

let toastTimer = null;
export function toast(msg) {
  let t = document.querySelector('.toast');
  if (!t) {
    t = document.createElement('div');
    t.className = 'toast';
    t.setAttribute('role', 'status');
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}
