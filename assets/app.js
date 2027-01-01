document.addEventListener('DOMContentLoaded', () => {
  const canObserve = 'IntersectionObserver' in window;
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const observer = canObserve && !reducedMotion ? new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('show');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.10 }) : null;
  document.querySelectorAll('.reveal').forEach(el => {
    if (observer) observer.observe(el);
    else el.classList.add('show');
  });

  const mobileBtn = document.querySelector('.mobile');
  const menu = document.querySelector('.menu');
  if (mobileBtn && menu) {
    mobileBtn.addEventListener('click', () => {
      const open = menu.classList.toggle('open');
      mobileBtn.setAttribute('aria-expanded', String(open));
    });
    menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
      menu.classList.remove('open');
      mobileBtn.setAttribute('aria-expanded', 'false');
    }));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        menu.classList.remove('open');
        mobileBtn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  const counters = document.querySelectorAll('[data-count]');
  const countObs = canObserve && !reducedMotion ? new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting || entry.target.dataset.done) return;
      entry.target.dataset.done = '1';
      const target = Number(entry.target.dataset.count);
      let n = 0;
      const step = Math.max(1, Math.ceil(target / 35));
      const timer = setInterval(() => {
        n = Math.min(target, n + step);
        entry.target.textContent = n + '+';
        if (n >= target) clearInterval(timer);
      }, 28);
      countObs.unobserve(entry.target);
    });
  }) : null;
  counters.forEach(c => {
    if (countObs) countObs.observe(c);
    else if (c.dataset.count) c.textContent = c.dataset.count + '+';
  });

  const enrollment = document.getElementById('enrollForm');
  if (enrollment) {
    const params = new URLSearchParams(window.location.search);
    const modality = params.get('modalidade');
    const course = params.get('curso');
    const courseSelect = document.getElementById('curso');
    const select = document.getElementById('modalidade');
    if (course && courseSelect && Array.from(courseSelect.options).some(option => option.value === course)) {
      courseSelect.value = course;
    }
    if (modality && select) {
      const map = {
        'presencial': 'Presencial',
        'online': 'Online',
        'domiciliar-standard': 'Domiciliar Standard',
        'domiciliar-premium': 'Domiciliar Premium',
        'video': 'Em vídeo'
      };
      if (map[modality]) select.value = map[modality];
    }
    enrollment.addEventListener('submit', e => {
      e.preventDefault();
      const get = id => document.getElementById(id)?.value.trim() || 'Não informado';
      const message = [
        'Olá, AFA Languages! Quero fazer a minha inscrição.',
        '',
        `Nome: ${get('nome')}`,
        `Telefone/WhatsApp: ${get('telefone')}`,
        `E-mail: ${get('email')}`,
        `Formação: ${get('curso')}`,
        `Modalidade: ${get('modalidade')}`,
        `Nível: ${get('nivel')}`,
        `Horário pretendido: ${get('horario')}`,
        `Observação: ${get('observacao')}`,
        '',
        'Peço a confirmação da disponibilidade e das próximas etapas.'
      ].join('\n');
      window.open('https://wa.me/244972408872?text=' + encodeURIComponent(message), '_blank', 'noopener');
    });
  }
});
// Client actions: copy payment data, identify proof and service requests.
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.copy-iban').forEach(btn => {
    btn.addEventListener('click', async () => {
      const value = btn.dataset.copy || '';
      try { await navigator.clipboard.writeText(value); } catch (_) {
        const area = document.createElement('textarea'); area.value = value; document.body.appendChild(area); area.select(); document.execCommand('copy'); area.remove();
      }
      const old = btn.textContent; btn.textContent = 'IBAN copiado ✓'; setTimeout(() => btn.textContent = old, 1800);
    });
  });

  const proofFile = document.getElementById('proofFile');
  const proofName = document.getElementById('proofName');
  const proofBtn = document.getElementById('proofBtn');
  if (proofFile && proofName && proofBtn) {
    proofFile.addEventListener('change', () => {
      proofName.textContent = proofFile.files?.[0] ? `Ficheiro selecionado: ${proofFile.files[0].name}` : 'Nenhum comprovativo selecionado.';
    });
    proofBtn.addEventListener('click', () => {
      const file = proofFile.files?.[0];
      const fileLabel = file ? file.name : 'ainda não selecionei o ficheiro';
      const message = `Olá, AFA Languages! Já efetuei o pagamento e quero enviar o meu comprovativo. Ficheiro: ${fileLabel}. Vou anexá-lo nesta conversa.`;
      window.open('https://wa.me/244972408872?text=' + encodeURIComponent(message), '_blank', 'noopener');
    });
  }

  const serviceForm = document.getElementById('serviceForm');
  if (serviceForm) {
    serviceForm.addEventListener('submit', e => {
      e.preventDefault();
      const get = id => document.getElementById(id)?.value.trim() || 'Não informado';
      const message = ['Olá, AFA Languages! Quero solicitar atendimento.', '', `Nome: ${get('serviceNome')}`, `Telefone/WhatsApp: ${get('serviceTelefone')}`, `Assunto: ${get('serviceTipo')}`, `Mensagem: ${get('serviceMensagem')}`, '', 'Aguardo a orientação da Academia.'].join('\n');
      window.open('https://wa.me/244972408872?text=' + encodeURIComponent(message), '_blank', 'noopener');
    });
  }
});
