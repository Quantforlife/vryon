(() => {
  const config = window.VYRON_CONFIG || {};
  const registerUrl = config.forms?.register || config.event?.registrationUrl;
  const contactEmail = config.forms?.contact || config.event?.email;
  const contactPhone = config.event?.phone;

  document.querySelectorAll('[data-form="register"]').forEach((link) => {
    if (registerUrl) link.href = registerUrl;
  });

  const contactLinks = document.querySelectorAll('[data-form="contact"]');
  const modal = document.getElementById('modal');
  const modalTitle = document.getElementById('modalTitle');
  const modalSub = document.getElementById('modalSub');
  const modalClose = document.getElementById('modalClose');

  if (!modal || !modalTitle || !modalSub || !modalClose) return;

  contactLinks.forEach((link) => {
    if (contactEmail) link.href = `mailto:${contactEmail}`;

    link.addEventListener('click', (event) => {
      event.preventDefault();
      showContactModal();
    });
  });

  function showContactModal() {
    modalTitle.textContent = 'CONTACT VYRON';
    modalSub.replaceChildren();

    if (contactEmail) {
      appendContactOption('EMAIL US', contactEmail, `mailto:${contactEmail}`);
    }

    if (contactPhone) {
      appendContactOption('CALL US', contactPhone, `tel:${contactPhone.replace(/\s+/g, '')}`);
    }

    modal.showModal();
  }

  function appendContactOption(label, value, href) {
    const option = document.createElement('span');
    option.className = 'modal-contact-option';

    const optionLabel = document.createElement('span');
    optionLabel.className = 'modal-contact-label';
    optionLabel.textContent = label;

    const optionLink = document.createElement('a');
    optionLink.href = href;
    optionLink.textContent = value;

    option.append(optionLabel, optionLink);
    modalSub.append(option);
  }

  function closeModal() {
    if (!modal.open) return;
    modal.classList.add('is-closing');
    setTimeout(() => {
      modal.close();
      modal.classList.remove('is-closing');
    }, 200);
  }

  modalClose.addEventListener('click', closeModal);
  modal.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeModal();
  });
  modal.addEventListener('click', (event) => {
    if (event.target === modal) closeModal();
  });
})();
