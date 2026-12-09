(() => {
    'use strict';

    function createQrVisibility(stage) {
        const revealDuration = 6000;
        let playing = false;
        let hideTimer;

        function reveal() {
            if (!playing) return;
            stage.removeAttribute('data-room-qr-hidden');
            clearTimeout(hideTimer);
            hideTimer = setTimeout(() => stage.setAttribute('data-room-qr-hidden', ''), revealDuration);
        }

        function revealOnTab(event) {
            if (event.key === 'Tab') reveal();
        }

        function sync(source) {
            const video = source?.querySelector('#mainVideo');
            const youtube = source?.querySelector('#queueYoutube');
            const songPlaying = Boolean(
                (video && !video.paused && !video.ended) ||
                youtube?.dataset.queueYoutubeState === '1'
            );
            if (songPlaying === playing) return;

            playing = songPlaying;
            clearTimeout(hideTimer);
            stage.toggleAttribute('data-room-qr-hidden', playing);
        }

        function destroy() {
            clearTimeout(hideTimer);
            document.removeEventListener('pointermove', reveal);
            document.removeEventListener('pointerdown', reveal);
            document.removeEventListener('keydown', revealOnTab);
        }

        document.addEventListener('pointermove', reveal, { passive: true });
        document.addEventListener('pointerdown', reveal, { passive: true });
        document.addEventListener('keydown', revealOnTab);
        return { sync, destroy };
    }

    window.RoomAccess = { createQrVisibility };

    const stage = document.getElementById('playerContainer');
    const player = stage?.querySelector('#player');
    if (player) {
        const qr = createQrVisibility(stage);
        const sync = () => qr.sync(stage);
        for (const event of ['play', 'pause', 'ended', 'emptied']) {
            player.addEventListener(event, sync, true);
        }
        new MutationObserver(sync).observe(player, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['data-queue-youtube-state']
        });
        sync();
    }

    for (const button of document.querySelectorAll('[data-copy-room-link]')) {
        const label = button.textContent;
        const link = document.getElementById(button.dataset.copyRoomLink);
        let feedbackTimer;

        button.addEventListener('click', async () => {
            if (!link?.href) return;
            const url = new URL(link.href);
            if (!url.searchParams.get('room')) return;

            const invitation = [
                '🎤 Vem cantar com a gente no Karaoke Party!',
                'Entre pelo link para participar da festa. Você pode escolher uma música para cantar, sugerir músicas ao DJ, votar nas apresentações e mandar recados de áudio. 🎶',
                url.href
            ].join('\n\n');

            try {
                await navigator.clipboard.writeText(invitation);
                button.textContent = 'Convite copiado!';
                clearTimeout(feedbackTimer);
                feedbackTimer = setTimeout(() => { button.textContent = label; }, 2000);
            } catch {
                window.prompt('Copie o convite para compartilhar:', invitation.replaceAll('\n\n', ' '));
            }
        });
    }
})();
