(() => {
    'use strict';
    let pendingPrompt = null;
    let installed = false;
    const standalone = window.matchMedia('(display-mode: standalone)');
    const buttons = () => document.querySelectorAll('[data-install-dj]');
    const refresh = () => buttons().forEach(button => {
        button.hidden = !pendingPrompt || installed || standalone.matches;
    });

    window.addEventListener('beforeinstallprompt', event => {
        event.preventDefault();
        pendingPrompt = event;
        refresh();
    });
    window.addEventListener('appinstalled', () => {
        installed = true;
        pendingPrompt = null;
        refresh();
    });
    standalone.addEventListener('change', refresh);

    document.addEventListener('DOMContentLoaded', () => {
        buttons().forEach(button => button.addEventListener('click', async () => {
            if (!pendingPrompt) return;
            const prompt = pendingPrompt;
            pendingPrompt = null;
            refresh();
            try {
                await prompt.prompt();
                await prompt.userChoice;
            } catch (error) {
                console.warn('Não foi possível abrir a instalação da cabine.', error);
            }
        }));
        refresh();
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('/sw.js').catch(error => {
                console.warn('Não foi possível registrar o app da cabine.', error);
            });
        }
    });
})();
