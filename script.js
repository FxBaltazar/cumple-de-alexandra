(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const body = document.body;
  const intro = $('#cinematicIntro');
  const enterButton = $('#enterExperience');
  const skipButton = $('#skipIntro');
  const eraButton = $('#eraBtn');
  const music = $('#bgMusic');
  const eraBackground = $('#eraBackground');
  const musicButton = $('#musicBtn');
  const musicText = $('#musicText');
  const effectsToggle = $('#effectsToggle');
  const effectsText = $('#effectsText');
  const volumeSlider = $('#volumeSlider');
  const volumeValue = $('#volumeValue');
  const eraText = $('#eraText');
  let effectsEnabled = true;
  let carouselIndex = 0;
  let toastTimer;
  let audioContext = null;
  let analyser = null;
  let audioSource = null;
  let audioFrame = 0;
  let frequencyData = null;
  let currentEra = 'hannah';
  const eraSong = { miley: music?.dataset.mileySrc || 'audio/angels-like-you.mp3', hannah: music?.dataset.hannahSrc || 'audio/wherever-i-go.mp3' };

  function changeEraSong(era) {
    if (!music) return;
    const wasPlaying = !music.paused;
    const nextSource = eraSong[era];
    if (!nextSource || music.getAttribute('src') === nextSource) return;
    music.pause();
    music.setAttribute('src', nextSource);
    music.load();
    setMusicState(false);
    if (wasPlaying) {
      const resume = async () => { await playCurrentMusic(); };
      resume();
    }
  }
  function changeEraBackground(era) {
    if (!eraBackground) return;

    const nextSource = era === 'hannah'
        ? eraBackground.dataset.hannahSrc
        : eraBackground.dataset.mileySrc;

    if (!nextSource) return;

    const currentSource = eraBackground.getAttribute('src');

    if (currentSource === nextSource) return;

    eraBackground.pause();
    eraBackground.setAttribute('src', nextSource);
    eraBackground.load();

    eraBackground.play().catch(error => {
        console.warn('No se pudo reproducir el fondo:', error);
    });
}

  function enterUniverse() {
    intro?.classList.add('hidden');
    window.setTimeout(() => { if (intro) intro.style.display = 'none'; }, 900);
    burstConfetti(36);
  }
  enterButton?.addEventListener('click', async () => {
    enterUniverse();
    if (music) await playCurrentMusic();
  });
  skipButton?.addEventListener('click', enterUniverse);

  function setMusicState(playing) {
    musicButton?.classList.toggle('playing', playing);
    body.classList.toggle('music-active', playing);
    musicText.textContent = playing ? (currentEra === 'hannah' ? 'WHEREVER I GO' : 'ANGELS LIKE YOU') : 'REPRODUCIR';
    musicButton?.setAttribute('aria-label', playing ? 'Pausar música' : 'Reproducir música');
    if (playing) startAudioReaction();
    else { cancelAnimationFrame(audioFrame); body.style.setProperty('--audio-level', '0'); body.style.setProperty('--audio-bass', '0'); }
  }

  function setupAudioVisualizer() {
    // La visualización es decorativa: no conectamos el elemento a WebAudio.
    // Así el audio nativo del navegador conserva siempre su salida a altavoces.
  }

  async function playCurrentMusic() {
    if (!music) return;
    music.volume = volumeSlider ? Number(volumeSlider.value) / 100 : music.volume;
    music.muted = false;
    try {
      await music.play();
      setMusicState(true);
      startAudioReaction();
    } catch (error) {
      console.error('No se pudo reproducir la canción:', error, music.currentSrc || music.src);
      const details = music.error ? ` (código ${music.error.code})` : '';
      showToast(`No se pudo reproducir ${music.currentSrc || music.src}${details}. Comprueba que el MP3 esté dentro de audio.`);
    }
  }

  function startAudioReaction() {
    cancelAnimationFrame(audioFrame);
    const animate = () => {
      if (!music || music.paused || music.ended) return;
      // Pulso visual mientras la pista se reproduce. La música sale directamente
      // del elemento <audio>, sin depender del visualizador ni de permisos WebAudio.
      const t = music.currentTime || (Date.now() / 1000);
      const level = 0.22 + (Math.sin(t * 5.2) + 1) * 0.16 + (Math.sin(t * 11.7) + 1) * 0.07;
      const bass = 0.16 + (Math.sin(t * 2.8) + 1) * 0.18;
      body.style.setProperty('--audio-level', Math.min(0.85, level).toFixed(3));
      body.style.setProperty('--audio-bass', Math.min(0.75, bass).toFixed(3));
      audioFrame = requestAnimationFrame(animate);
    };
    audioFrame = requestAnimationFrame(animate);
  }

  musicButton?.addEventListener('click', async () => {
    if (!music) return;
    if (music.paused) {
      await playCurrentMusic();
    } else { music.pause(); setMusicState(false); }
  });
  music?.addEventListener('ended', () => setMusicState(false));
  music?.addEventListener('error', () => {
    setMusicState(false);
    const code = music.error?.code;
    const reason = ({ 1: 'carga cancelada', 2: 'error al leer el archivo', 3: 'formato/códec no compatible', 4: 'archivo o ruta no compatible' })[code] || 'error de audio';
    showToast(`Problema con ${music.currentSrc || music.src}: ${reason}.`);
  });
  music?.addEventListener('pause', () => setMusicState(false));
  music?.addEventListener('play', () => setMusicState(true));
  if (music && volumeSlider) {
    music.volume = Number(volumeSlider.value) / 100;
    volumeSlider.addEventListener('input', () => {
      music.volume = Number(volumeSlider.value) / 100;
      if (volumeValue) volumeValue.textContent = `${volumeSlider.value}%`;
    });
  }

  eraButton?.addEventListener('click', () => {
    const hannah = !body.classList.contains('hannah-mode');
    currentEra = hannah ? 'hannah' : 'miley';
    body.classList.toggle('hannah-mode', hannah);
    body.classList.toggle('miley-mode', !hannah);
    if (eraText) eraText.textContent = hannah ? 'WHEREVER I GO' : 'ANGELS LIKE YOU';
    changeEraSong(currentEra);
    changeEraBackground(currentEra);
    eraButton?.setAttribute('aria-label', hannah ? 'Cambiar a la era Miley Cyrus' : 'Cambiar a la era Hannah Montana');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', hannah ? '#071a2b' : '#ff3dbd');
    document.title = hannah ? 'Hannah Montana ✦ Birthday Edition' : 'Miley Cyrus ✦ Birthday Edition';
    $('#mainSubtitle').textContent = hannah
      ? 'You get the best of both worlds! Best friends, big dreams and a little sparkle. 💖🎤'
      : 'Alexandra, hoy el universo entero se ilumina para celebrar tu vida. 💜✨';
    $('#envelopeSeal').textContent = hannah ? '♡' : '✦';
    const trackHeading = $('.setlist-section .section-heading h2');
    if (trackHeading) trackHeading.innerHTML = hannah ? 'Hannah Montana <span>♫</span>' : 'Miley Cyrus <span>♫</span>';
    const trackIntro = $('.setlist-section .section-heading p:last-child');
    if (trackIntro) trackIntro.textContent = hannah ? 'Wherever I Go · la banda sonora de esta era.' : 'Angels Like You · la banda sonora de esta era.';
    burstConfetti(55);
  });

  
  const envelope = $('#envelopeContainer');
  envelope?.addEventListener('click', () => {
    const isOpen = envelope.classList.toggle('open');
    envelope.setAttribute('aria-expanded', String(isOpen));
    $('#envelopeHint').textContent = isOpen ? 'TU MENSAJE ESTÁ ABIERTO ♡' : 'TOCA EL SELLO PARA ABRIR TU CARTA';
    if (isOpen) burstConfetti(75);
  });

  // ============================================
// TRES EXPERIENCIAS DE CUMPLEAÑOS
// ============================================

const birthdayAudio = document.getElementById('felicidadesAudio');
const cameraMemoryPanel = document.getElementById('cameraMemoryPanel');

let birthdayOriginalMusicVolume = null;
let birthdayCameraStream = null;


// --------------------------------------------
// AUDIO DE FELICITACIONES
// --------------------------------------------

function lowerMusicForBirthday() {

    if (!music) return;

    if (birthdayOriginalMusicVolume === null) {
        birthdayOriginalMusicVolume = music.volume;
    }

    music.volume = 0.04;
}

function restoreMusicAfterBirthday() {

    if (!music || birthdayOriginalMusicVolume === null) return;

    music.volume = birthdayOriginalMusicVolume;
    birthdayOriginalMusicVolume = null;
}

function stopBirthdayAudio() {

    if (!birthdayAudio) return;

    birthdayAudio.pause();
    birthdayAudio.currentTime = 0;

    restoreMusicAfterBirthday();
}

async function playBirthdayAudio() {

    if (!birthdayAudio) return;

    // Evitar sonidos simultáneos del video de la galería.
    document.querySelectorAll('.gallery-grid video').forEach(video => {
        video.pause();
    });

    birthdayAudio.currentTime = 0;
    birthdayAudio.volume = 0.55;

    lowerMusicForBirthday();

    try {
        await birthdayAudio.play();
    } catch (error) {
        restoreMusicAfterBirthday();
        console.error('No se pudo reproducir felicidades.mp3:', error);
    }
}

birthdayAudio?.addEventListener('ended', () => {
    restoreMusicAfterBirthday();
});


// --------------------------------------------
// ACTIVACIÓN Y CONTROL DE CÁMARA
// --------------------------------------------

const openCameraButton = document.getElementById('openBirthdayCamera');
const captureCameraButton = document.getElementById('captureBirthdayPhoto');
const closeCameraButton = document.getElementById('closeBirthdayCamera');

const cameraPreview = document.getElementById('birthdayCameraPreview');
const cameraCaptureArea = document.getElementById('cameraCaptureArea');

const capturedPhoto = document.getElementById('birthdayCapturedPhoto');
const downloadPhoto = document.getElementById('downloadBirthdayPhoto');
const photoCanvas = document.getElementById('birthdayPhotoCanvas');

const cameraMessage = document.getElementById('cameraPermissionMessage');


async function startBirthdayCamera() {

    if (!navigator.mediaDevices?.getUserMedia) {

        cameraMessage.textContent =
            'Tu navegador no permite acceder a la cámara desde esta dirección. Abre la página mediante HTTPS o localhost.';

        return;
    }

    try {

        cameraMessage.textContent = 'Esperando permiso para utilizar la cámara...';

        birthdayCameraStream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: {
                facingMode: { ideal: 'user' },
                width: { ideal: 1280 },
                height: { ideal: 720 }
            }
        });

        cameraPreview.srcObject = birthdayCameraStream;

        await cameraPreview.play();

        cameraCaptureArea.hidden = false;
        openCameraButton.hidden = true;

        cameraMessage.textContent =
            'Cámara activa. Cuando estés lista, toma tu fotografía.';

    } catch (error) {

        stopBirthdayCamera();

        if (error.name === 'NotAllowedError') {

            cameraMessage.textContent =
                'No se concedió permiso para utilizar la cámara. Puedes continuar sin tomar una foto.';

        } else if (error.name === 'NotFoundError') {

            cameraMessage.textContent =
                'No encontramos una cámara disponible en este dispositivo.';

        } else {

            cameraMessage.textContent =
                'No fue posible activar la cámara. Comprueba que no esté siendo utilizada por otra aplicación.';

        }

        console.error('Error de cámara:', error);
    }
}


function takeBirthdayPhoto() {

    if (!cameraPreview.videoWidth || !birthdayCameraStream) {

        cameraMessage.textContent = 'La cámara todavía no está preparada.';
        return;
    }

    const width = cameraPreview.videoWidth;
    const height = cameraPreview.videoHeight;

    photoCanvas.width = width;
    photoCanvas.height = height;

    const context = photoCanvas.getContext('2d');

    context.drawImage(cameraPreview, 0, 0, width, height);

    // La fotografía queda en memoria dentro de esta página.
    const photoData = photoCanvas.toDataURL('image/png');

    capturedPhoto.src = photoData;
    capturedPhoto.hidden = false;

    downloadPhoto.href = photoData;
    downloadPhoto.hidden = false;

    cameraMessage.textContent =
        '¡Fotografía tomada! Tu recuerdo está listo. Puedes descargarlo cuando quieras.';
}


function stopBirthdayCamera() {

    if (birthdayCameraStream) {

        birthdayCameraStream.getTracks().forEach(track => {
            track.stop();
        });

        birthdayCameraStream = null;
    }

    if (cameraPreview) {
        cameraPreview.pause();
        cameraPreview.srcObject = null;
    }

    if (cameraCaptureArea) {
        cameraCaptureArea.hidden = true;
    }

    if (openCameraButton) {
        openCameraButton.hidden = false;
    }
}


// Eventos de los controles de cámara
openCameraButton?.addEventListener('click', startBirthdayCamera);

captureCameraButton?.addEventListener('click', takeBirthdayPhoto);

closeCameraButton?.addEventListener('click', () => {

    stopBirthdayCamera();

    cameraMessage.textContent =
        'La cámara está apagada. Tu fotografía sigue disponible.';
});


// Apagar también si se abandona la página.
window.addEventListener('pagehide', stopBirthdayCamera);


// --------------------------------------------
// VOLTEO DE LAS TRES TARJETAS
// --------------------------------------------

const birthdayFlipCards = document.querySelectorAll('.flip-card');

birthdayFlipCards.forEach((card, index) => {

    card.addEventListener('click', () => {

        const isOpening = !card.classList.contains('flipped');

        card.classList.toggle('flipped', isOpening);

        card.setAttribute('aria-pressed', String(isOpening));

        // PRIMERA TARJETA: canción de cumpleaños.
        if (index === 0) {

            if (isOpening) {
                playBirthdayAudio();
            } else {
                stopBirthdayAudio();
            }
        }

        // Si se abre otra experiencia, detener el audio.
        else if (isOpening) {
            stopBirthdayAudio();
        }

        // TERCERA TARJETA: mostrar la experiencia fotográfica.
        if (index === 2 && cameraMemoryPanel) {

            cameraMemoryPanel.hidden = !isOpening;

            if (!isOpening) {
                stopBirthdayCamera();
                cameraMessage.textContent = '';
            }
        }

    });

});

  const track = $('#carouselTrack');
  const dots = $$('#carouselDots button');
  function updateCarousel() {
    if (track) track.style.transform = `translateX(-${carouselIndex * 100}%)`;
    dots.forEach((dot, index) => dot.classList.toggle('active', index === carouselIndex));
  }
  $('#nextBtn')?.addEventListener('click', () => { carouselIndex = (carouselIndex + 1) % 3; updateCarousel(); });
  $('#prevBtn')?.addEventListener('click', () => { carouselIndex = (carouselIndex + 2) % 3; updateCarousel(); });
  dots.forEach((dot, index) => dot.addEventListener('click', () => { carouselIndex = index; updateCarousel(); }));

  const giftModal = $('#giftModal');
  const giftButton = $('#interactiveGift');
  function openGift() {
    if (!giftModal) return;
    giftModal.classList.add('open');
    giftModal.setAttribute('aria-hidden', 'false');
    body.style.overflow = 'hidden';
    burstConfetti(110);
    $('#closeGiftBtn')?.focus();
  }
  function closeGift() {
    giftModal?.classList.remove('open');
    giftModal?.setAttribute('aria-hidden', 'true');
    body.style.overflow = '';
    giftButton?.focus();
  }
  giftButton?.addEventListener('click', openGift);
  $('#closeGiftBtn')?.addEventListener('click', closeGift);
  $('#closeGiftButton')?.addEventListener('click', closeGift);
  giftModal?.addEventListener('click', event => { if (event.target.matches('[data-close-modal]')) closeGift(); });

  const lightbox = $('#lightbox');
  const lightboxImage = $('#lightboxImage');
  $$('.photo-card').forEach(card => {
    const img = $('img', card);
    img?.addEventListener('error', () => card.classList.add('photo-missing'));
    img?.addEventListener('load', () => card.classList.remove('photo-missing'));
    card.addEventListener('click', () => {
      const source = card.dataset.full;
      if (!source || card.classList.contains('photo-missing') || !img?.naturalWidth) {
        showToast('Añade tu foto en la carpeta imagenes para verla aquí.');
        return;
      }
      lightboxImage.src = source;
      $('#lightboxCaption').textContent = $('.photo-caption', card)?.textContent.trim() || '';
      lightbox.classList.add('open');
      lightbox.setAttribute('aria-hidden', 'false');
      body.style.overflow = 'hidden';
      $('#closeLightbox')?.focus();
    });
  });
  function closeLightbox() {
    lightbox?.classList.remove('open');
    lightbox?.setAttribute('aria-hidden', 'true');
    body.style.overflow = '';
    lightboxImage?.removeAttribute('src');
  }
  $('#closeLightbox')?.addEventListener('click', closeLightbox);
  lightbox?.addEventListener('click', event => { if (event.target === lightbox) closeLightbox(); });
  $('#giftRealImage')?.addEventListener('error', () => { $('.gift-image-placeholder')?.classList.add('visible'); $('#giftRealImage')?.setAttribute('hidden', 'hidden'); });
  $('#giftRealImage')?.addEventListener('load', () => { $('.gift-image-placeholder')?.classList.remove('visible'); $('#giftRealImage')?.removeAttribute('hidden'); });

  effectsToggle?.addEventListener('click', () => {
    effectsEnabled = !effectsEnabled;
    body.classList.toggle('no-effects', !effectsEnabled);
    effectsToggle.setAttribute('aria-pressed', String(effectsEnabled));
    if (effectsText) effectsText.textContent = effectsEnabled ? 'EFECTOS ACTIVOS' : 'EFECTOS PAUSADOS';
  });

  function showToast(message) {
    const toast = $('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('show'), 3000);
  }
  function burstConfetti(amount = 45) {
    if (!effectsEnabled || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const symbols = ['✦', '✧', '♡', '✿', '⋆'];
    const colors = ['#ffc857', '#ff38b8', '#bca7ff', '#f7f0ff', '#7828ff'];
    for (let i = 0; i < amount; i++) {
      const piece = document.createElement('span');
      piece.className = 'confetti-piece';
      piece.textContent = symbols[Math.floor(Math.random() * symbols.length)];
      piece.style.left = `${Math.random() * 100}vw`;
      piece.style.color = colors[Math.floor(Math.random() * colors.length)];
      piece.style.setProperty('--size', `${10 + Math.random() * 14}px`);
      piece.style.setProperty('--fall', `${2.2 + Math.random() * 2.4}s`);
      piece.style.setProperty('--drift', `${-100 + Math.random() * 200}px`);
      piece.style.setProperty('--spin', `${180 + Math.random() * 900}deg`);
      document.body.appendChild(piece);
      window.setTimeout(() => piece.remove(), 5000);
    }
  }

  
const starfield = $('#starfield');

if (starfield && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {

  // Cantidad equilibrada para móviles y pantallas grandes.
  const isMobile = window.innerWidth < 600;
  const count = isMobile ? 14 : 48;

  for (let i = 0; i < count; i++) {
    const star = document.createElement('span');

    star.className = 'floating-star';

    // Mezcla de pequeños destellos y estrellas más visibles.
    star.textContent = Math.random() > 0.55 ? '✧' : '·';

    // Posiciones distribuidas por toda la pantalla.
    star.style.left = `${Math.random() * 100}%`;
    star.style.top = `${Math.random() * 100}%`;

    // Tamaños un poco mayores, con variedad.
    const size = isMobile
      ? 14 + Math.random() * 17
      : 15 + Math.random() * 19;

    star.style.fontSize = `${size}px`;

    // Movimiento suave y pausas aleatorias.
    star.style.setProperty('--duration', `${4 + Math.random() * 5}s`);
    star.style.setProperty('--delay', `${-Math.random() * 7}s`);

    starfield.appendChild(star);
  }
}

  // =============================================
// VIDEO DE GALERÍA + MEZCLA AUTOMÁTICA DE AUDIO
// =============================================

const galleryVideos = $$('.gallery-grid video');

const GALLERY_VIDEO_MUSIC_VOLUME = 0.04;

let activeGalleryVideos = new Set();
let previousMusicVolume = null;


// Bajar el volumen de la música de fondo
function lowerBackgroundMusic(video) {

    if (activeGalleryVideos.size === 0) {

        previousMusicVolume = music
            ? music.volume
            : (volumeSlider
                ? Number(volumeSlider.value) / 100
                : 0.55);
    }

    activeGalleryVideos.add(video);

    if (music) {
        music.volume = GALLERY_VIDEO_MUSIC_VOLUME;
    }
}


// Restaurar el volumen original
function restoreBackgroundMusic(video) {

    if (!activeGalleryVideos.has(video)) return;

    activeGalleryVideos.delete(video);

    // Si todavía hay otro video reproduciéndose,
    // mantenemos la música baja.
    if (activeGalleryVideos.size > 0) {
        if (music) {
            music.volume = GALLERY_VIDEO_MUSIC_VOLUME;
        }
        return;
    }

    if (music) {

        const restoredVolume = previousMusicVolume !== null
            ? previousMusicVolume
            : (volumeSlider
                ? Number(volumeSlider.value) / 100
                : music.volume);

        music.volume = restoredVolume;
    }

    previousMusicVolume = null;
}


// Preparar cada video de la galería
galleryVideos.forEach(video => {

    // El video no debe comenzar automáticamente.
    video.autoplay = false;
    video.removeAttribute('autoplay');

    // Debe tener sonido y terminar normalmente.
    video.muted = false;
    video.defaultMuted = false;
    video.removeAttribute('muted');

    video.loop = false;
    video.removeAttribute('loop');

    video.volume = 1;
    video.controls = true;
    video.playsInline = true;
    video.preload = 'metadata';


    // Utilizar el marco de la fotografía si existe.
    let container = video.closest('.photo-frame');

    // Si no existe, crear un contenedor propio.
    if (!container) {

        container = document.createElement('div');
        container.className = 'gallery-video-wrap';

        video.parentNode.insertBefore(container, video);
        container.appendChild(video);
    }

    container.classList.add('gallery-video-container');


    // Crear el botón central de reproducción.
    const playOverlay = document.createElement('div');

    playOverlay.className = 'gallery-video-play';
    playOverlay.setAttribute('role', 'button');
    playOverlay.setAttribute('tabindex', '0');
    playOverlay.setAttribute('aria-label', 'Reproducir video');

    container.appendChild(playOverlay);


    // Actualizar el botón según el estado del video.
    function updateVideoButton() {

        const playing = !video.paused && !video.ended;

        container.classList.toggle('video-playing', playing);

        playOverlay.setAttribute(
            'aria-label',
            playing ? 'Video reproduciéndose' : 'Reproducir video'
        );
    }


    // Reproducir al pulsar el icono central.
    async function startGalleryVideo(event) {

        event.preventDefault();
        event.stopPropagation();

        if (!video.paused && !video.ended) return;

        video.muted = false;
        video.volume = 1;

        try {
            await video.play();
        } catch (error) {

            restoreBackgroundMusic(video);
            updateVideoButton();

            console.error('Error al reproducir el video:', error);

            showToast(
                'No se pudo reproducir el video. Comprueba el archivo.'
            );
        }
    }

    playOverlay.addEventListener('click', startGalleryVideo);

    playOverlay.addEventListener('keydown', event => {

        if (event.key === 'Enter' || event.key === ' ') {
            startGalleryVideo(event);
        }
    });


    // Al reproducir: bajar la música.
    video.addEventListener('play', () => {
        lowerBackgroundMusic(video);
        updateVideoButton();
    });


    // Al pausar: recuperar la música.
    video.addEventListener('pause', () => {
        restoreBackgroundMusic(video);
        updateVideoButton();
    });


    // Al terminar: recuperar la música.
    video.addEventListener('ended', () => {
        restoreBackgroundMusic(video);
        updateVideoButton();
    });


    // Si ocurre un error, recuperar el volumen.
    video.addEventListener('error', () => {

        restoreBackgroundMusic(video);
        updateVideoButton();

        showToast('No se pudo cargar el video de la galería.');
    });

    updateVideoButton();
});


// Si se modifica el volumen desde el control superior
// durante la reproducción, guardamos el nuevo valor
// para restaurarlo al terminar el video.
volumeSlider?.addEventListener('input', () => {

    if (activeGalleryVideos.size > 0) {

        previousMusicVolume = Number(volumeSlider.value) / 100;

        if (music) {
            music.volume = GALLERY_VIDEO_MUSIC_VOLUME;
        }
    }
});


// Si la canción comienza mientras el video se reproduce,
// mantenerla en volumen bajo.
music?.addEventListener('play', () => {

    if (activeGalleryVideos.size > 0) {
        music.volume = GALLERY_VIDEO_MUSIC_VOLUME;
    }
});

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (giftModal?.classList.contains('open')) closeGift();
      if (lightbox?.classList.contains('open')) closeLightbox();
      if (intro && !intro.classList.contains('hidden')) enterUniverse();
    }
  });
})();
