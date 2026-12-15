document.querySelectorAll('[data-menu-toggle]').forEach(button => {
  button.addEventListener('click', () => {
    const nav = document.querySelector('.nav');
    const open = nav.classList.toggle('menu-open');
    button.setAttribute('aria-expanded', String(open));
  });
});

const grid = document.querySelector('[data-portfolio-grid]');
const projectData = document.querySelector('#portfolio-data');
const projects = projectData ? JSON.parse(projectData.textContent) : [];
function applyFilter(category) {
  if (!grid) return;
  let shown = 0;
  grid.querySelectorAll('[data-category]').forEach(card => {
    card.hidden = category !== 'all' && card.dataset.category !== category;
    if (!card.hidden) shown++;
  });
  document.querySelectorAll('[data-filter]').forEach(button => {
    const selected = button.dataset.filter === category;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  const status = document.querySelector('[data-filter-status]');
  if (status) status.textContent = `${shown} ${shown === 1 ? 'projeto' : 'projetos'}`;
}
document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => applyFilter(button.dataset.filter)));

grid?.addEventListener('click', event => {
  const flipButton = event.target.closest('[data-open-flip]');
  if (flipButton) return openFlip(projects[Number(flipButton.dataset.openFlip)], flipButton);
  const imageButton = event.target.closest('[data-open-image]');
  if (imageButton) openImage(projects[Number(imageButton.dataset.openImage)]);
});

const imageDialog = document.querySelector('[data-image-dialog]');
function openImage(project) {
  if (!imageDialog || !project) return;
  const full = imageDialog.querySelector('[data-image-full]');
  full.src = project.image;
  full.alt = project.alt || project.title;
  imageDialog.querySelector('[data-image-title]').textContent = project.title;
  imageDialog.querySelector('[data-image-description]').textContent = project.description || '';
  const gallery = imageDialog.querySelector('[data-image-gallery]');
  gallery.replaceChildren();
  const images = [project.image, ...(project.gallery || [])];
  if (images.length > 1) images.forEach((src, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = `Imagem ${index + 1}`;
    button.setAttribute('aria-pressed', String(index === 0));
    button.addEventListener('click', () => {
      full.src = src;
      full.alt = `${project.title} — imagem ${index + 1}`;
      gallery.querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    });
    gallery.appendChild(button);
  });
  imageDialog.showModal();
}
document.querySelector('[data-image-close]')?.addEventListener('click', () => imageDialog.close());
imageDialog?.addEventListener('click', event => { if (event.target === imageDialog) imageDialog.close(); });

const attachments = document.querySelector('#attachments');
attachments?.addEventListener('change', () => {
  const names = document.querySelector('[data-file-names]');
  names.textContent = attachments.files.length ? [...attachments.files].map(file => file.name).join(' · ') : 'Nenhum arquivo selecionado.';
});
const serviceSelect = document.querySelector('#service');
if (serviceSelect) {
  const requested = new URLSearchParams(location.search).get('servico');
  const options = {
    'Diagramação de livros':'Diagramação de livro ou revista',
    'Revistas e relatórios':'Relatório, catálogo ou publicação',
    'Identidade visual':'Identidade visual / logotipo',
    'Materiais gráficos e apresentações':'Folder ou material gráfico',
    'Criação de sites':'Site / projeto digital'
  };
  if (options[requested]) serviceSelect.value = options[requested];
}

// O conteúdo do portfólio é gerado como HTML no build, inclusive sem JavaScript.
let activeFlip = null;
let flipSessionId = 0;
let flipOpening = false;
let lastFlipTrigger = null;

async function openFlip(project, trigger = null) {
  const modal = document.querySelector('[data-flip-modal]');
  if (!modal || !project || !project.pdf || flipOpening) return;
  const title = modal.querySelector('[data-flip-title]');
  const loading = modal.querySelector('[data-flip-loading]');
  const book = modal.querySelector('[data-flip-book]');
  const counter = modal.querySelector('[data-flip-counter]');
  const prev = modal.querySelector('[data-flip-prev]');
  const next = modal.querySelector('[data-flip-next]');
  if (!title || !loading || !book || !counter) return;

  flipOpening = true;
  const session = ++flipSessionId;
  lastFlipTrigger = trigger || document.activeElement;
  if (activeFlip) {
    try { activeFlip.destroy(); } catch (error) { console.warn('PageFlip destroy:', error); }
    activeFlip = null;
  }
  book.replaceChildren();
  counter.textContent = '';
  if (prev) prev.disabled = true;
  if (next) next.disabled = true;
  modal.classList.add('is-open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('flip-open');
  title.textContent = project.title || 'Publicação Angá';
  loading.hidden = false;
  loading.textContent = 'Preparando as páginas…';
  modal.querySelector('[data-flip-close] button, button[data-flip-close]')?.focus();

  try {
    if (!window.pdfjsLib || !window.St || !window.St.PageFlip) throw new Error('As bibliotecas do leitor não carregaram.');
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const pdf = await window.pdfjsLib.getDocument(project.pdf).promise;
    if (session !== flipSessionId) return;
    const pageWidth = window.innerWidth < 650 ? Math.max(240, window.innerWidth - 42) : 420;
    const pageHeight = Math.round(pageWidth * 1.414);

    for (let i = 1; i <= pdf.numPages; i++) {
      if (session !== flipSessionId) return;
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale: 1 });
      const scale = Math.min(1.7, (pageWidth * 2) / viewport.width);
      const vp = page.getViewport({ scale });
      const wrap = document.createElement('div');
      wrap.className = 'page';
      wrap.dataset.density = 'soft';
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(vp.width);
      canvas.height = Math.ceil(vp.height);
      wrap.appendChild(canvas);
      book.appendChild(wrap);
      await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
    }
    if (session !== flipSessionId) return;
    loading.hidden = true;
    const instance = new window.St.PageFlip(book, {
      width: pageWidth, height: pageHeight, size: 'stretch',
      minWidth: 240, maxWidth: pageWidth, minHeight: 340, maxHeight: pageHeight,
      showCover: true, drawShadow: true, flippingTime: 650,
      usePortrait: true, startPage: 0, autoSize: true, maxShadowOpacity: 0.12
    });
    instance.loadFromHTML(book.querySelectorAll('.page'));
    activeFlip = instance;
    const update = () => {
      if (session !== flipSessionId || activeFlip !== instance) return;
      const current = instance.getCurrentPageIndex();
      counter.textContent = `Página ${Math.min(pdf.numPages, current + 1)} de ${pdf.numPages}`;
      if (prev) prev.disabled = current === 0;
      if (next) next.disabled = current >= pdf.numPages - 1;
    };
    instance.on('flip', update);
    update();
  } catch (error) {
    if (session === flipSessionId) {
      console.error('Erro ao abrir PageFlip:', error);
      loading.hidden = false;
      loading.textContent = 'Não foi possível carregar o leitor. Feche esta janela e use o link Abrir PDF abaixo do projeto.';
    }
  } finally {
    if (session === flipSessionId) flipOpening = false;
  }
}

function closeFlip() {
  const modal = document.querySelector('[data-flip-modal]');
  if (!modal) return;
  flipSessionId++;
  flipOpening = false;
  if (modal.contains(document.activeElement)) document.activeElement.blur();
  modal.classList.remove('is-open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('flip-open');
  if (activeFlip) {
    try { activeFlip.destroy(); } catch (error) { console.warn('PageFlip destroy:', error); }
    activeFlip = null;
  }
  const book = modal.querySelector('[data-flip-book]');
  if (book) book.replaceChildren();
  const counter = modal.querySelector('[data-flip-counter]');
  if (counter) counter.textContent = '';
  const loading = modal.querySelector('[data-flip-loading]');
  if (loading) { loading.hidden = false; loading.textContent = 'Preparando as páginas…'; }
  const prev = modal.querySelector('[data-flip-prev]');
  const next = modal.querySelector('[data-flip-next]');
  if (prev) prev.disabled = true;
  if (next) next.disabled = true;
  if (lastFlipTrigger && document.contains(lastFlipTrigger)) lastFlipTrigger.focus({ preventScroll: true });
}

document.querySelectorAll('[data-flip-close]').forEach(el => el.addEventListener('click', closeFlip));
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeFlip(); });
document.querySelector('[data-flip-prev]')?.addEventListener('click', () => activeFlip?.flipPrev());
document.querySelector('[data-flip-next]')?.addEventListener('click', () => activeFlip?.flipNext());
