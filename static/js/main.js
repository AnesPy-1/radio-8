const players = Array.from(document.querySelectorAll(".js-player"));
const audios = Array.from(document.querySelectorAll("audio"));

function formatTime(totalSeconds) {
    if (!Number.isFinite(totalSeconds)) {
        return "0:00";
    }
    const seconds = Math.max(0, Math.floor(totalSeconds));
    const minutes = Math.floor(seconds / 60);
    const remainder = seconds % 60;
    const hours = Math.floor(minutes / 60);
    const displayMinutes = hours > 0 ? String(minutes % 60).padStart(2, "0") : String(minutes);
    const displaySeconds = String(remainder).padStart(2, "0");
    return hours > 0 ? `${hours}:${displayMinutes}:${displaySeconds}` : `${displayMinutes}:${displaySeconds}`;
}

function pauseAll(exceptId) {
    audios.forEach((audio) => {
        if (audio.id && audio.id !== exceptId) {
            audio.pause();
        }
    });
    players.forEach((player) => {
        if (player.dataset.audioId !== exceptId) {
            const button = player.querySelector(".js-play");
            if (button) {
                const playLabel = button.dataset.playLabel || "Play";
                button.textContent = playLabel;
                button.classList.remove("is-playing");
            }
        }
    });
}

players.forEach((player) => {
    const audioId = player.dataset.audioId;
    const audio = document.getElementById(audioId);
    const button = player.querySelector(".js-play");
    const seekBar = player.querySelector(".js-seek");
    const progress = player.querySelector(".player__progress");
    const currentTimeLabel = player.querySelector(".js-current");
    const durationLabel = player.querySelector(".js-duration");

    if (!audio || !button || !seekBar || !progress || !currentTimeLabel || !durationLabel) {
        return;
    }

    const playLabel = button.dataset.playLabel || "Play";
    const pauseLabel = button.dataset.pauseLabel || "Pause";

    const fallbackDuration = player.dataset.fallbackDuration || durationLabel.textContent;
    durationLabel.textContent = fallbackDuration;

    button.addEventListener("click", () => {
        if (audio.paused) {
            pauseAll(audioId);
            const playPromise = audio.play();
            button.textContent = pauseLabel;
            button.classList.add("is-playing");
            player.classList.add("is-playing");
            if (playPromise && typeof playPromise.catch === "function") {
                playPromise.catch(() => {
                    button.textContent = playLabel;
                    button.classList.remove("is-playing");
                    player.classList.remove("is-playing");
                });
            }
        } else {
            audio.pause();
            button.textContent = playLabel;
            button.classList.remove("is-playing");
            player.classList.remove("is-playing");
        }
    });

    const seekTo = (clientX) => {
        if (!Number.isFinite(audio.duration) || audio.duration <= 0) {
            return;
        }
        const rect = seekBar.getBoundingClientRect();
        if (rect.width <= 0) {
            return;
        }
        const ratio = (clientX - rect.left) / rect.width;
        audio.currentTime = Math.min(Math.max(ratio, 0), 1) * audio.duration;
    };

    seekBar.addEventListener("click", (event) => {
        seekTo(event.clientX);
    });

    let isSeeking = false;
    let seekStartX = 0;
    let seekStartTime = 0;
    seekBar.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        if (!event.isPrimary) {
            return;
        }
        isSeeking = true;
        seekStartX = event.clientX;
        seekStartTime = audio.currentTime || 0;
        seekBar.setPointerCapture(event.pointerId);
        seekTo(event.clientX);
    });
    seekBar.addEventListener("pointermove", (event) => {
        if (!isSeeking) {
            return;
        }
        if (!Number.isFinite(audio.duration) || audio.duration <= 0) {
            return;
        }
        const rect = seekBar.getBoundingClientRect();
        if (rect.width <= 0) {
            return;
        }
        const delta = (seekStartX - event.clientX) / rect.width;
        const nextTime = seekStartTime + delta * audio.duration;
        audio.currentTime = Math.min(Math.max(nextTime, 0), audio.duration);
    });
    seekBar.addEventListener("pointerup", (event) => {
        isSeeking = false;
        if (seekBar.hasPointerCapture(event.pointerId)) {
            seekBar.releasePointerCapture(event.pointerId);
        }
    });
    seekBar.addEventListener("pointercancel", (event) => {
        isSeeking = false;
        if (seekBar.hasPointerCapture(event.pointerId)) {
            seekBar.releasePointerCapture(event.pointerId);
        }
    });
    seekBar.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
            return;
        }
        if (!Number.isFinite(audio.duration) || audio.duration <= 0) {
            return;
        }
        event.preventDefault();
        const delta = event.key === "ArrowRight" ? 5 : -5;
        const nextTime = audio.currentTime + delta;
        audio.currentTime = Math.min(Math.max(nextTime, 0), audio.duration);
    });

    audio.addEventListener("loadedmetadata", () => {
        durationLabel.textContent = formatTime(audio.duration);
    });

    audio.addEventListener("timeupdate", () => {
        const percent = audio.duration ? (audio.currentTime / audio.duration) * 100 : 0;
        progress.style.width = `${percent}%`;
        seekBar.setAttribute("aria-valuenow", String(Math.round(percent)));
        currentTimeLabel.textContent = formatTime(audio.currentTime);
    });

    audio.addEventListener("ended", () => {
        button.textContent = playLabel;
        button.classList.remove("is-playing");
        player.classList.remove("is-playing");
        progress.style.width = "0%";
    });
});

const dateNodes = Array.from(document.querySelectorAll(".js-date"));
if (dateNodes.length > 0) {
    const formatter = new Intl.DateTimeFormat("fa-IR", {
        year: "numeric",
        month: "long",
        day: "numeric",
    });
    dateNodes.forEach((node) => {
        const raw = node.dataset.date;
        if (!raw) {
            return;
        }
        const parsed = new Date(raw);
        if (!Number.isNaN(parsed.getTime())) {
            node.textContent = formatter.format(parsed);
        }
    });
}

const preloader = document.querySelector(".js-preloader");
if (preloader) {
    const root = document.documentElement;
    let finished = false;
    const finishLoading = () => {
        if (finished) {
            return;
        }
        finished = true;
        root.classList.remove("is-loading");
        root.classList.add("is-loaded");
        preloader.classList.add("is-hidden");
        window.setTimeout(() => {
            preloader.remove();
        }, 450);
    };

    const fallbackTimer = window.setTimeout(finishLoading, 3500);

    if (document.readyState === "complete") {
        window.clearTimeout(fallbackTimer);
        finishLoading();
    } else {
        window.addEventListener(
            "load",
            () => {
                window.clearTimeout(fallbackTimer);
                finishLoading();
            },
            { once: true }
        );
    }
}

const flashes = Array.from(document.querySelectorAll(".flash"));
if (flashes.length > 0) {
    flashes.forEach((flash) => {
        window.setTimeout(() => {
            flash.classList.add("is-leaving");
        }, 4400);
        window.setTimeout(() => {
            if (flash && flash.parentElement) {
                flash.remove();
            }
        }, 5100);
    });
}
