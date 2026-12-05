const dialog = document.querySelector('#request');
const form = dialog.querySelector('form');
const title = dialog.querySelector('#request-title');
const selection = dialog.querySelector('.selection');
const success = dialog.querySelector('.success');
const result = dialog.querySelector('.result');

const problems = {
  draft: 'Дует из окна',
  jam: 'Створка заедает или плохо закрывается',
  glass: 'Треснул стеклопакет'
};

document.querySelectorAll('[data-request]').forEach((button) => {
  button.addEventListener('click', () => {
    const problem = problems[button.dataset.request];
    form.reset();
    form.hidden = false;
    success.hidden = true;
    title.textContent = problem ? 'Заявка на ремонт' : 'Заказать звонок';
    dialog.setAttribute('aria-label', title.textContent);
    selection.textContent = problem || '';
    selection.hidden = !problem;
    dialog.showModal();
  });
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const subject = selection.hidden ? 'Заказать звонок' : selection.textContent;
  result.textContent = 'Демо-заявка проверена: «' + subject + '».';
  form.reset();
  form.hidden = true;
  success.hidden = false;
  success.querySelector('button').focus();
});

dialog.querySelectorAll('.close, [data-close]').forEach((button) => {
  button.addEventListener('click', () => dialog.close());
});

