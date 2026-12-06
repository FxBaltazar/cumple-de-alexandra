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
  let audioTimer = 0;
  let backgroundWasPlaying = false;
  let currentEra = 'hannah';

  const eraSong = {
    miley: music?.dataset.mileySrc || 'audio/angels-like-you.mp3',
    hannah: music?.dataset.hannahSrc || 'audio/wherever-i-go.mp3'
  };

  // --------------------------------------------------
  // VIDEO DE FONDO: SE CONSERVA EN TODAS LAS PANTALLAS
  // --------------------------------------------------

  function changeEraBackground(era) {
    if (!eraBackground) return;

    const nextSource = era === 'hannah'
      ? eraBackground.dataset.hannahSrc
      : eraBackground.dataset.mileySrc;

    if (!nextSource) return;

    const currentSource = eraBackground.getAttribute('src');

    if (currentSource !== nextSource) {
      eraBackground.pause();
      eraBackground.setAttribute('src', nextSource);
      eraBackground.load();
    }

    // El video está silenciado, por eso puede reproducirse automáticamente.
    eraBackground.play().catch(error => {
      console.warn('No se pudo reproducir el video de fondo:', error);
    });
  }

  function startEraBackground() {
    changeEraBackground(currentEra);
  }

  // --------------------------------------------------
  // INTRODUCCIÓN
  // --------------------------------------------------

  function enterUniverse() {
    intro?.classList.add('hidden');
    startEraBackground();

    window.setTimeout(() => {
      if (intro) intro.style.display = 'none';
    }, 900);

    burstConfetti(36);
  }

  enterButton?.addEventListener('click', async () => {
    enterUniverse();
    if (music) await playCurrentMusic();
  });

  skipButton?.addEventListener('click', enterUniverse);

  // --------------------------------------------------
  // AUDIO Y VISUALIZADOR LIGERO
  // --------------------------------------------------

  function stopAudioReaction() {
    if (audioTimer) {
      window.clearInterval(audioTimer);
      audioTimer = 0;
    }
  }

  function startAudioReaction() {
    stopAudioReaction();

    const update = () => {
      if (!music || music.paused || music.ended) {
        stopAudioReaction();
        return;
      }

      const t = music.currentTime || (Date.now() / 1000);
      const level = 0.22
        + (Math.sin(t * 5.2) + 1) * 0.16
        + (Math.sin(t * 11.7) + 1) * 0.07;
      const bass = 0.16 + (Math.sin(t * 2.8) + 1) * 0.18;

      body.style.setProperty('--audio-level', Math.min(0.85, level).toFixed(3));
      body.style.setProperty('--audio-bass', Math.min(0.75, bass).toFixed(3));
    };

    update();
    // El pulso visual se actualiza unas 5-6 veces por segundo,
    // suficiente para conservar la sensación musical en móviles.
    audioTimer = window.setInterval(update, 180);
  }

  function setMusicState(playing) {
    musicButton?.classList.toggle('playing', playing);
    body.classList.toggle('music-active', playing);

    if (musicText) {
      musicText.textContent = playing
        ? (currentEra === 'hannah' ? 'WHEREVER I GO' : 'ANGELS LIKE YOU')
        : 'REPRODUCIR';
    }

    musicButton?.setAttribute(
      'aria-label',
      playing ? 'Pausar música' : 'Reproducir música'
    );

    if (playing) {
      startAudioReaction();
    } else {
      stopAudioReaction();
      body.style.setProperty('--audio-level', '0');
      body.style.setProperty('--audio-bass', '0');
    }
  }

  function setupAudioVisualizer() {
    // Visualizador decorativo: el audio continúa usando la salida nativa del navegador.
  }

  async function playCurrentMusic() {
    if (!music) return;

    music.volume = volumeSlider
      ? Number(volumeSlider.value) / 100
      : music.volume;
    music.muted = false;

    try {
      await music.play();
      setMusicState(true);
    } catch (error) {
      console.error('No se pudo reproducir la canción:', error, music.currentSrc || music.src);
      const details = music.error ? ` (código ${music.error.code})` : '';
      showToast(`No se pudo reproducir ${music.currentSrc || music.src}${details}. Comprueba que el MP3 esté dentro de audio.`);
    }
  }

  musicButton?.addEventListener('click', async () => {
    if (!music) return;

    if (music.paused) {
      await playCurrentMusic();
    } else {
      music.pause();
      setMusicState(false);
    }
  });

  music?.addEventListener('ended', () => setMusicState(false));
  music?.addEventListener('error', () => {
    setMusicState(false);
    const code = music.error?.code;
    const reason = ({
      1: 'carga cancelada',
      2: 'error al leer el archivo',
      3: 'formato/códec no compatible',
      4: 'archivo o ruta no compatible'
    })[code] || 'error de audio';
    showToast(`Problema con ${music.currentSrc || music.src}: ${reason}.`);
  });
  music?.addEventListener('pause', () => setMusicState(false));
  music?.addEventListener('play', () => setMusicState(true));

  if (music && volumeSlider) {
    music.volume = Number(volumeSlider.value) / 100;

    volumeSlider.addEventListener('input', () => {
      // Si otro audio tiene prioridad, el volumen principal se conserva bajo.
      const birthdayPlaying = birthdayAudio && !birthdayAudio.paused;
      const galleryPlaying = activeGalleryVideos.size > 0;

      if (birthdayPlaying) {
        birthdayOriginalMusicVolume = Number(volumeSlider.value) / 100;
        music.volume = 0.04;
      } else if (galleryPlaying) {
        previousMusicVolume = Number(volumeSlider.value) / 100;
        music.volume = GALLERY_VIDEO_MUSIC_VOLUME;
      } else {
        music.volume = Number(volumeSlider.value) / 100;
      }

      if (volumeValue) volumeValue.textContent = `${volumeSlider.value}%`;
    });
  }

  // Cambiar de canción cuando se cambia de era.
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
      playCurrentMusic();
    }
  }

  // --------------------------------------------------
  // CAMBIO DE ERA
  // --------------------------------------------------

  eraButton?.addEventListener('click', () => {
    const hannah = !body.classList.contains('hannah-mode');
    currentEra = hannah ? 'hannah' : 'miley';

    body.classList.toggle('hannah-mode', hannah);
    body.classList.toggle('miley-mode', !hannah);

    if (eraText) eraText.textContent = hannah ? 'WHEREVER I GO' : 'ANGELS LIKE YOU';

    changeEraSong(currentEra);
    changeEraBackground(currentEra);

    eraButton.setAttribute(
      'aria-label',
      hannah ? 'Cambiar a la era Miley Cyrus' : 'Cambiar a la era Hannah Montana'
    );

    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      'content',
      hannah ? '#071a2b' : '#ff3dbd'
    );

    document.title = hannah
      ? 'Hannah Montana ✦ Birthday Edition'
      : 'Miley Cyrus ✦ Birthday Edition';

    const mainSubtitle = $('#mainSubtitle');
    if (mainSubtitle) {
      mainSubtitle.textContent = hannah
        ? 'You get the best of both worlds! Best friends, big dreams and a little sparkle. 💖🎤'
        : 'Alexandra, hoy el universo entero se ilumina para celebrar tu vida. 💜✨';
    }

    const envelopeSeal = $('#envelopeSeal');
    if (envelopeSeal) envelopeSeal.textContent = hannah ? '♡' : '✦';

    const trackHeading = $('.setlist-section .section-heading h2');
    if (trackHeading) {
      trackHeading.innerHTML = hannah
        ? 'Hannah Montana <span>♫</span>'
        : 'Miley Cyrus <span>♫</span>';
    }

    const trackIntro = $('.setlist-section .section-heading p:last-child');
    if (trackIntro) {
      trackIntro.textContent = hannah
        ? 'Wherever I Go · la banda sonora de esta era.'
        : 'Angels Like You · la banda sonora de esta era.';
    }

    burstConfetti(55);
  });

  // --------------------------------------------------
  // SOBRE DE CUMPLEAÑOS
  // --------------------------------------------------

  const envelope = $('#envelopeContainer');
  envelope?.addEventListener('click', () => {
    const isOpen = envelope.classList.toggle('open');
    envelope.setAttribute('aria-expanded', String(isOpen));

    const envelopeHint = $('#envelopeHint');
    if (envelopeHint) {
      envelopeHint.textContent = isOpen
        ? 'TU MENSAJE ESTÁ ABIERTO ♡'
        : 'TOCA EL SELLO PARA ABRIR TU CARTA';
    }

    if (isOpen) burstConfetti(75);
  });

  // --------------------------------------------------
  // TRES EXPERIENCIAS DE CUMPLEAÑOS
  // --------------------------------------------------

  const birthdayAudio = $('#felicidadesAudio');
  const cameraMemoryPanel = $('#cameraMemoryPanel');
  let birthdayOriginalMusicVolume = null;
  let birthdayCameraStream = null;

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

    // Evitar que coincidan el audio de felicitaciones y el video de galería.
    $$('.gallery-grid video').forEach(video => video.pause());

    birthdayAudio.currentTime = 0;
    birthdayAudio.volume = 0.55;
    lowerMusicForBirthday();

    try {
      await birthdayAudio.play();
    } catch (error) {
      restoreMusicAfterBirthday();
      console.error('No se pudo reproducir Felicidades.mp3:', error);
      showToast('No se pudo reproducir Felicidades.mp3. Comprueba la carpeta audio.');
    }
  }

  birthdayAudio?.addEventListener('ended', restoreMusicAfterBirthday);
  birthdayAudio?.addEventListener('error', () => {
    restoreMusicAfterBirthday();
    showToast('No se pudo cargar audio/Felicidades.mp3. Comprueba el nombre del archivo.');
  });

  // --------------------------------------------------
  // CÁMARA Y FOTOGRAFÍA PRIVADA EN EL DISPOSITIVO
  // --------------------------------------------------

  const openCameraButton = $('#openBirthdayCamera');
  const captureCameraButton = $('#captureBirthdayPhoto');
  const closeCameraButton = $('#closeBirthdayCamera');
  const cameraPreview = $('#birthdayCameraPreview');
  const cameraCaptureArea = $('#cameraCaptureArea');
  const capturedPhoto = $('#birthdayCapturedPhoto');
  const downloadPhoto = $('#downloadBirthdayPhoto');
  const photoCanvas = $('#birthdayPhotoCanvas');
  const cameraMessage = $('#cameraPermissionMessage');

  async function startBirthdayCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      if (cameraMessage) {
        cameraMessage.textContent = 'Tu navegador no permite acceder a la cámara desde esta dirección. Abre la página mediante HTTPS o localhost.';
      }
      return;
    }

    try {
      if (cameraMessage) cameraMessage.textContent = 'Esperando permiso para utilizar la cámara...';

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

      if (cameraCaptureArea) cameraCaptureArea.hidden = false;
      if (openCameraButton) openCameraButton.hidden = true;
      if (cameraMessage) cameraMessage.textContent = 'Cámara activa. Cuando estés lista, toma tu fotografía.';
    } catch (error) {
      stopBirthdayCamera();

      if (cameraMessage) {
        if (error.name === 'NotAllowedError') {
          cameraMessage.textContent = 'No se concedió permiso para utilizar la cámara. Puedes continuar sin tomar una foto.';
        } else if (error.name === 'NotFoundError') {
          cameraMessage.textContent = 'No encontramos una cámara disponible en este dispositivo.';
        } else {
          cameraMessage.textContent = 'No fue posible activar la cámara. Comprueba que no esté siendo utilizada por otra aplicación.';
        }
      }

      console.error('Error de cámara:', error);
    }
  }

  function takeBirthdayPhoto() {
    if (!cameraPreview?.videoWidth || !birthdayCameraStream || !photoCanvas) {
      if (cameraMessage) cameraMessage.textContent = 'La cámara todavía no está preparada.';
      return;
    }

    const width = cameraPreview.videoWidth;
    const height = cameraPreview.videoHeight;
    photoCanvas.width = width;
    photoCanvas.height = height;

    const context = photoCanvas.getContext('2d');
    if (!context) return;

    context.drawImage(cameraPreview, 0, 0, width, height);

    // La fotografía se conserva en memoria local de esta página.
    const photoData = photoCanvas.toDataURL('image/png');
    capturedPhoto.src = photoData;
    capturedPhoto.hidden = false;
    downloadPhoto.href = photoData;
    downloadPhoto.hidden = false;

    if (cameraMessage) {
      cameraMessage.textContent = '¡Fotografía tomada! Tu recuerdo está listo. Puedes descargarlo cuando quieras.';
    }
  }

  function stopBirthdayCamera() {
    if (birthdayCameraStream) {
      birthdayCameraStream.getTracks().forEach(track => track.stop());
      birthdayCameraStream = null;
    }

    if (cameraPreview) {
      cameraPreview.pause();
      cameraPreview.srcObject = null;
    }

    if (cameraCaptureArea) cameraCaptureArea.hidden = true;
    if (openCameraButton) openCameraButton.hidden = false;
  }

  openCameraButton?.addEventListener('click', startBirthdayCamera);
  captureCameraButton?.addEventListener('click', takeBirthdayPhoto);
  closeCameraButton?.addEventListener('click', () => {
    stopBirthdayCamera();
    if (cameraMessage) cameraMessage.textContent = 'La cámara está apagada. Tu fotografía sigue disponible.';
  });

  window.addEventListener('pagehide', stopBirthdayCamera);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && birthdayCameraStream) {
      stopBirthdayCamera();
      if (cameraMessage) cameraMessage.textContent = 'La cámara se apagó al salir de la página.';
    }
  });

  // --------------------------------------------------
  // VOLTEO DE LAS TRES TARJETAS
  // --------------------------------------------------

  $$('.flip-card').forEach((card, index) => {
    card.addEventListener('click', () => {
      const isOpening = !card.classList.contains('flipped');
      card.classList.toggle('flipped', isOpening);
      card.setAttribute('aria-pressed', String(isOpening));

      if (index === 0) {
        if (isOpening) playBirthdayAudio();
        else stopBirthdayAudio();
      } else if (isOpening) {
        stopBirthdayAudio();
      }

      // Si se abre otra tarjeta, cerrar cualquier cámara que siga activa.
      if (index !== 2 && isOpening && cameraMemoryPanel && !cameraMemoryPanel.hidden) {
        stopBirthdayCamera();
        cameraMemoryPanel.hidden = true;
        if (cameraMessage) cameraMessage.textContent = '';
      }

      if (index === 2 && cameraMemoryPanel) {
        cameraMemoryPanel.hidden = !isOpening;

        if (!isOpening) {
          stopBirthdayCamera();
          if (cameraMessage) cameraMessage.textContent = '';
        }
      }
    });
  });

  // --------------------------------------------------
  // CARRUSEL DE MEMORIES
  // --------------------------------------------------

  const track = $('#carouselTrack');
  const dots = $$('#carouselDots button');

  function updateCarousel() {
    if (track) track.style.transform = `translateX(-${carouselIndex * 100}%)`;
    dots.forEach((dot, index) => dot.classList.toggle('active', index === carouselIndex));
  }

  $('#nextBtn')?.addEventListener('click', () => {
    carouselIndex = (carouselIndex + 1) % 3;
    updateCarousel();
  });

  $('#prevBtn')?.addEventListener('click', () => {
    carouselIndex = (carouselIndex + 2) % 3;
    updateCarousel();
  });

  dots.forEach((dot, index) => {
    dot.addEventListener('click', () => {
      carouselIndex = index;
      updateCarousel();
    });
  });

  // --------------------------------------------------
  // LIGHTBOX DE FOTOGRAFÍAS
  // --------------------------------------------------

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
      const caption = $('.photo-caption', card);
      const lightboxCaption = $('#lightboxCaption');
      if (lightboxCaption) lightboxCaption.textContent = caption?.textContent.trim() || '';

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
  lightbox?.addEventListener('click', event => {
    if (event.target === lightbox) closeLightbox();
  });

  // --------------------------------------------------
  // VÍDEO DE GALERÍA Y MEZCLA DE AUDIO
  // --------------------------------------------------

  const galleryVideos = $$('.gallery-grid video');
  const GALLERY_VIDEO_MUSIC_VOLUME = 0.04;
  const activeGalleryVideos = new Set();
  let previousMusicVolume = null;

  function lowerBackgroundMusic(video) {
    if (activeGalleryVideos.size === 0) {
      previousMusicVolume = music
        ? music.volume
        : (volumeSlider ? Number(volumeSlider.value) / 100 : 0.55);
    }

    activeGalleryVideos.add(video);
    if (music) music.volume = GALLERY_VIDEO_MUSIC_VOLUME;
  }

  function restoreBackgroundMusic(video) {
    if (!activeGalleryVideos.has(video)) return;

    activeGalleryVideos.delete(video);

    if (activeGalleryVideos.size > 0) {
      if (music) music.volume = GALLERY_VIDEO_MUSIC_VOLUME;
      return;
    }

    if (music) {
      const restoredVolume = previousMusicVolume !== null
        ? previousMusicVolume
        : (volumeSlider ? Number(volumeSlider.value) / 100 : music.volume);
      music.volume = restoredVolume;
    }

    previousMusicVolume = null;
  }

  galleryVideos.forEach(video => {
    video.autoplay = false;
    video.removeAttribute('autoplay');
    video.muted = false;
    video.defaultMuted = false;
    video.removeAttribute('muted');
    video.loop = false;
    video.removeAttribute('loop');
    video.volume = 1;
    video.controls = true;
    video.playsInline = true;
    video.preload = 'metadata';

    let container = video.closest('.photo-frame');

    if (!container) {
      container = document.createElement('div');
      container.className = 'gallery-video-wrap';
      video.parentNode.insertBefore(container, video);
      container.appendChild(video);
    }

    container.classList.add('gallery-video-container');

    const playOverlay = document.createElement('button');
    playOverlay.className = 'gallery-video-play';
    playOverlay.type = 'button';
    playOverlay.setAttribute('aria-label', 'Reproducir video');
    playOverlay.setAttribute('title', 'Reproducir video');
    container.appendChild(playOverlay);

    function updateVideoButton() {
      const playing = !video.paused && !video.ended;
      container.classList.toggle('video-playing', playing);
      playOverlay.setAttribute('aria-label', playing ? 'Video reproduciéndose' : 'Reproducir video');
    }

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
        showToast('No se pudo reproducir el video. Comprueba el archivo.');
      }
    }

    playOverlay.addEventListener('click', startGalleryVideo);

    video.addEventListener('play', () => {
      lowerBackgroundMusic(video);
      updateVideoButton();
    });

    video.addEventListener('pause', () => {
      restoreBackgroundMusic(video);
      updateVideoButton();
    });

    video.addEventListener('ended', () => {
      restoreBackgroundMusic(video);
      updateVideoButton();
    });

    video.addEventListener('error', () => {
      restoreBackgroundMusic(video);
      updateVideoButton();
      showToast('No se pudo cargar el video de la galería.');
    });

    updateVideoButton();
  });

  // Si se cambia el volumen mientras el video de galería está activo,
  // se guarda ese nuevo volumen para restaurarlo después.
  volumeSlider?.addEventListener('input', () => {
    if (activeGalleryVideos.size > 0) {
      previousMusicVolume = Number(volumeSlider.value) / 100;
      if (music) music.volume = GALLERY_VIDEO_MUSIC_VOLUME;
    }
  });

  music?.addEventListener('play', () => {
    if (activeGalleryVideos.size > 0) music.volume = GALLERY_VIDEO_MUSIC_VOLUME;
  });

  // --------------------------------------------------
  // BOTÓN DE EFECTOS
  // --------------------------------------------------

  effectsToggle?.addEventListener('click', () => {
    effectsEnabled = !effectsEnabled;
    body.classList.toggle('no-effects', !effectsEnabled);
    effectsToggle.setAttribute('aria-pressed', String(effectsEnabled));
    if (effectsText) effectsText.textContent = effectsEnabled ? 'DESACTIVAR EFECTOS' : 'ACTIVAR EFECTOS';
  });

  // --------------------------------------------------
  // MENSAJES Y CONFETI
  // --------------------------------------------------

  function showToast(message) {
    const toast = $('#toast');
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('show'), 3000);
  }

  function burstConfetti(amount = 45) {
    if (!effectsEnabled || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // Menos nodos temporales en móviles para evitar tirones.
    if (window.matchMedia('(max-width: 700px)').matches) {
      amount = Math.min(amount, 16);
    }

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

  // --------------------------------------------------
  // ESTRELLAS DECORATIVAS
  // --------------------------------------------------

  const starfield = $('#starfield');

  if (starfield && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const isMobile = window.matchMedia('(max-width: 700px)').matches;
    const count = isMobile ? 12 : 48;

    for (let i = 0; i < count; i++) {
      const star = document.createElement('span');
      star.className = 'floating-star';
      star.textContent = Math.random() > 0.55 ? '✧' : '·';
      star.style.left = `${Math.random() * 100}%`;
      star.style.top = `${Math.random() * 100}%`;

      const size = isMobile
        ? 12 + Math.random() * 12
        : 15 + Math.random() * 19;

      star.style.fontSize = `${size}px`;
      star.style.setProperty('--duration', `${4 + Math.random() * 5}s`);
      star.style.setProperty('--delay', `${-Math.random() * 7}s`);
      starfield.appendChild(star);
    }
  }

  // --------------------------------------------------
  // PAUSAR TRABAJO NO ESENCIAL CUANDO LA PESTAÑA NO SE VE
  // --------------------------------------------------

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopAudioReaction();

      if (eraBackground && !eraBackground.paused) {
        backgroundWasPlaying = true;
        eraBackground.pause();
      }
      return;
    }

    if (music && !music.paused) startAudioReaction();

    if (backgroundWasPlaying && eraBackground) {
      backgroundWasPlaying = false;
      eraBackground.play().catch(() => {});
    }
  });

  // --------------------------------------------------
  // ACCESOS DE TECLADO
  // --------------------------------------------------

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (lightbox?.classList.contains('open')) closeLightbox();
      if (intro && !intro.classList.contains('hidden')) enterUniverse();
    }
  });

  // Mantener estas referencias disponibles para la inicialización de la página.
  setupAudioVisualizer();
})();
