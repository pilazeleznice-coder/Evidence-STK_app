(() => {
  const categories = {
    service: 'Servis',
    inspection: 'STK a emise',
    insurance: 'Pojištění',
    fuel: 'Tankování',
    tires: 'Pneumatiky',
    tolls: 'Dálniční známka a mýto',
    parking: 'Parkování',
    other: 'Ostatní'
  };
  const money = new Intl.NumberFormat('cs-CZ', { style: 'currency', currency: 'CZK' });
  const calendar = new Intl.DateTimeFormat('cs-CZ', { dateStyle: 'medium' });

  function localDate() {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }

  function mount(host, { vehicle, save, escape, notify }) {
    let expenses = vehicle.expenses || [];
    let filter = '';
    function render() {
      const shown = expenses.filter(entry => !filter || entry.category === filter)
        .sort((a, b) => b.date.localeCompare(a.date));
      const total = shown.reduce((sum, entry) => sum + entry.amount, 0);
      host.innerHTML = `<h3>Výdaje vozidla</h3>
        <div class="fields">
          <label>Kategorie výdajů<select data-filter><option value="">Všechny</option>${options(filter)}</select></label>
          <div class="actions"><button type="button" class="btn" data-add>Přidat výdaj</button></div>
        </div>
        <p><strong>${filter ? 'Celkem v kategorii' : 'Celkem'} ${money.format(total / 100)}</strong></p>
        <div data-editor></div>
        ${shown.length ? shown.map(entry => `<div class="detailrow">
          <div><strong>${escape(categories[entry.category] || 'Ostatní')}</strong> · ${calendar.format(new Date(entry.date + 'T12:00:00'))}
          ${entry.note ? `<div style="overflow-wrap:anywhere">${escape(entry.note)}</div>` : ''}</div>
          <div><strong>${money.format(entry.amount / 100)}</strong><br>
          <button type="button" class="btn light" data-edit="${escape(entry.id)}">Upravit</button></div>
        </div>`).join('') : '<p>Žádné výdaje k zobrazení.</p>'}`;
      host.querySelector('[data-filter]').onchange = event => {
        filter = event.target.value;
        render();
        host.querySelector('[data-filter]').focus();
      };
      host.querySelector('[data-add]').onclick = () => editor();
      host.querySelectorAll('[data-edit]').forEach(button => {
        button.onclick = () => editor(expenses.find(entry => entry.id === button.dataset.edit));
      });
    }

    function options(selected) {
      return Object.entries(categories).map(([key, label]) =>
        `<option value="${key}"${selected === key ? ' selected' : ''}>${label}</option>`).join('');
    }

    function editor(entry) {
      host.querySelector('[data-editor]').innerHTML = `<form>
        <fieldset style="border:0;padding:0;min-width:0">
          <legend>${entry ? 'Upravit výdaj' : 'Nový výdaj'}</legend>
          <div class="fields">
            <label>Datum<input name="date" type="date" required value="${escape(entry?.date || localDate())}"></label>
            <label>Kategorie<select name="category">${options(entry?.category || filter || 'service')}</select></label>
            <label>Částka v Kč<input name="amount" inputmode="decimal" required value="${entry ? (entry.amount / 100).toFixed(2).replace('.', ',') : ''}" placeholder="Např. 1 250,50"></label>
            <label class="wide">Poznámka<textarea name="note" maxlength="500" rows="2">${escape(entry?.note || '')}</textarea></label>
          </div>
          <p data-error class="form-save-error" role="alert" hidden></p>
          <div class="actions">
            ${entry ? '<button type="button" class="btn danger" data-delete>Smazat výdaj</button>' : ''}
            <button type="button" class="btn light" data-cancel>Zrušit</button>
            <button type="submit" class="btn">Uložit výdaj</button>
          </div>
        </fieldset>
      </form>`;
      const form = host.querySelector('[data-editor] form');
      const fields = form.querySelector('fieldset');
      const error = form.querySelector('[data-error]');
      form.elements.amount.focus();
      form.querySelector('[data-cancel]').onclick = () => {
        form.remove();
        host.querySelector('[data-add]').focus();
      };
      async function commit(next, message, category = filter) {
        fields.disabled = true;
        error.hidden = true;
        try {
          if (await save(next)) {
            expenses = next;
            filter = category;
            render();
            host.querySelector('[data-add]').focus();
            notify(message);
            return;
          }
          error.textContent = 'Zápis výdaje se nepodařil. Zkuste to znovu.';
          error.hidden = false;
        } finally {
          fields.disabled = false;
        }
      }
      if (entry) {
        form.querySelector('[data-delete]').onclick = () => {
          if (confirm('Opravdu smazat tento výdaj?')) {
            return commit(expenses.filter(item => item.id !== entry.id), 'Výdaj smazán');
          }
        };
      }
      form.onsubmit = event => {
        event.preventDefault();
        if (fields.disabled) return;
        const data = new FormData(form);
        const value = data.get('amount').replace(/\s/g, '').replace(',', '.');
        const amount = Math.round(Number(value) * 100);
        if (!/^\d{1,9}(\.\d{1,2})?$/.test(value) || amount <= 0) {
          error.textContent = 'Zadejte kladnou částku v Kč, nejvýše na dvě desetinná místa.';
          error.hidden = false;
          form.elements.amount.focus();
          return;
        }
        const updated = {
          id: entry?.id || crypto.randomUUID(),
          date: data.get('date'),
          category: data.get('category'),
          amount,
          note: data.get('note').trim()
        };
        const next = entry ? expenses.map(item => item.id === entry.id ? updated : item) : [...expenses, updated];
        return commit(next, 'Výdaj uložen v zařízení', filter ? updated.category : '');
      };
    }

    render();
  }

  window.STKVehicleExpenses = { mount };
})();
