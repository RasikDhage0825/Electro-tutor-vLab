function toggleAssistantDrawer() {
    const drawer = document.getElementById('assistant-drawer');
    const toggle = document.getElementById('assistant-drawer-toggle');
    const isClosed = drawer.classList.toggle('closed');
    toggle.classList.toggle('drawer-closed', isClosed);
    toggle.setAttribute('aria-expanded', String(!isClosed));
    toggle.textContent = isClosed ? '🤖 ◀' : '🤖 ▶';
    document.body.classList.toggle('assistant-open', !isClosed);
    setTimeout(() => resizeCanvas(), 300);
}
