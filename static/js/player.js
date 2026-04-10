(() => {
    const root = document.querySelector(".js-pod-player");
    if (!root) {
        return;
    }

    const mini = root.querySelector(".js-player-mini");
    const drawer = root.querySelector(".js-player-drawer");
    const closeBtn = root.querySelector(".js-player-close");
    const hideBtn = root.querySelector(".js-player-hide");
    const toggleButtons = root.querySelectorAll(".js-toggle");
    const seekBars = root.querySelectorAll(".js-seek");
    const progressBars = root.querySelectorAll(".js-progress");
    const titleMini = root.querySelector(".js-title-mini");
    const podcastMini = root.querySelector(".js-podcast-mini");
    const titleFull = root.querySelector(".js-title-full");
    const podcastFull = root.querySelector(".js-podcast-full");
    const coverMini = root.querySelector(".js-cover-mini");
    const coverFull = root.querySelector(".js-cover-full");
    const currentLabel = root.querySelector(".js-current");
    const durationLabel = root.querySelector(".js-duration");
    const speedBtn = root.querySelector(".js-speed");
    const volumeSlider = root.querySelector(".js-volume");
    const shareBtn = root.querySelector(".js-share");
    const backwardBtn = root.querySelector(".js-backward");
    const forwardBtn = root.querySelector(".js-forward");
    const metaMessage = root.querySelector(".pod-player__meta");

    const audio = new Audio();
    audio.preload = "metadata";
    audio.crossOrigin = "anonymous";

    const storageKey = (id) => `radio8:position:${id}`;
    const lastEpisodeKey = "radio8:lastEpisode";
    const playbackStateKey = "radio8:playback";

    const speedOptions = [1, 1.5, 2];
    let speedIndex = 0;
    let currentEpisode = null;
    let lastSave = 0;
    let pendingSeek = null;

    const getCookie = (name) => {
        const value = document.cookie
            .split(";")
            .map((cookie) => cookie.trim())
            .find((cookie) => cookie.startsWith(`${name}=`));
        if (!value) return null;
        return decodeURIComponent(value.split("=").slice(1).join("="));
    };

    const recordPlay = (episodeId) => {
        if (!episodeId) return;
        const csrfToken = getCookie("csrftoken");
        fetch(`/episodes/${episodeId}/play/`, {
            method: "POST",
            headers: {
                ...(csrfToken ? { "X-CSRFToken": csrfToken } : {}),
            },
            credentials: "same-origin",
        }).catch(() => {});
    };

    const formatTime = (totalSeconds) => {
        if (!Number.isFinite(totalSeconds) || totalSeconds < 0) {
            return "0:00";
        }
        const seconds = Math.floor(totalSeconds);
        const minutes = Math.floor(seconds / 60);
        const remainder = seconds % 60;
        const hours = Math.floor(minutes / 60);
        const displayMinutes = hours > 0 ? String(minutes % 60).padStart(2, "0") : String(minutes);
        const displaySeconds = String(remainder).padStart(2, "0");
        return hours > 0 ? `${hours}:${displayMinutes}:${displaySeconds}` : `${displayMinutes}:${displaySeconds}`;
    };

    const persistState = () => {
        if (!currentEpisode) {
            localStorage.removeItem(playbackStateKey);
            return;
        }
        const payload = {
            id: currentEpisode.id,
            time: Number.isFinite(audio.currentTime) ? audio.currentTime : 0,
            isPlaying: !audio.paused,
            title: currentEpisode.title,
            podcast: currentEpisode.podcast,
            audio: currentEpisode.audio,
            cover: currentEpisode.cover,
            link: currentEpisode.link,
        };
        localStorage.setItem(playbackStateKey, JSON.stringify(payload));
    };

    const setPlayingState = (isPlaying) => {
        root.classList.toggle("is-playing", isPlaying);
    };

    const setLoadingState = (isLoading) => {
        root.classList.toggle("is-loading", isLoading);
    };

    const setStatus = (text = "", isError = false) => {
        if (!metaMessage) return;
        metaMessage.textContent = text;
        metaMessage.classList.toggle("pod-player__meta--error", Boolean(isError));
        metaMessage.style.opacity = text ? 1 : 0;
    };

    const episodeNodes = Array.from(document.querySelectorAll("[data-episode]"));
    const episodes = episodeNodes
        .map((node) => ({
            id: node.dataset.episodeId,
            title: node.dataset.title || "",
            audio: node.dataset.audio || "",
            cover: node.dataset.cover || "",
            podcast: node.dataset.podcast || root.dataset.podcast || "",
            link: node.dataset.link || window.location.href,
            node,
        }))
        .filter((episode) => episode.id && episode.audio);

    if (episodes.length === 0) {
        setStatus("اپیزودی برای پخش پیدا نشد.", true);
        return;
    }

    const updateProgress = () => {
        const duration = audio.duration || 0;
        const percent = duration > 0 ? (audio.currentTime / duration) * 100 : 0;
        progressBars.forEach((bar) => {
            bar.style.width = `${percent}%`;
        });
        seekBars.forEach((bar) => {
            bar.setAttribute("aria-valuenow", String(Math.round(percent)));
        });
        if (currentLabel) {
            currentLabel.textContent = formatTime(audio.currentTime);
        }
        if (durationLabel && Number.isFinite(duration) && duration > 0) {
            durationLabel.textContent = formatTime(duration);
        }
    };

    const applyEpisode = (episode) => {
        currentEpisode = episode;
        root.classList.remove("is-hidden");
        root.classList.remove("is-empty");

        if (titleMini) titleMini.textContent = episode.title || "";
        if (podcastMini) podcastMini.textContent = episode.podcast || "";
        if (titleFull) titleFull.textContent = episode.title || "";
        if (podcastFull) podcastFull.textContent = episode.podcast || "";

        if (coverMini) {
            coverMini.src = episode.cover || "";
            coverMini.alt = episode.title || "";
        }
        if (coverFull) {
            coverFull.src = episode.cover || "";
            coverFull.alt = episode.title || "";
        }

        audio.src = episode.audio;
        audio.load();
        updateProgress();

        localStorage.setItem(lastEpisodeKey, episode.id);
        const savedPosition = localStorage.getItem(storageKey(episode.id));
        if (savedPosition) {
            const parsed = Number(savedPosition);
            if (Number.isFinite(parsed)) {
                pendingSeek = parsed;
            }
        }
    };

    const safePlay = async () => {
        try {
            setLoadingState(true);
            const playPromise = audio.play();
            if (playPromise && typeof playPromise.then === "function") {
                await playPromise;
            }
            setStatus("");
            setPlayingState(true);
        } catch (err) {
            setPlayingState(false);
            setStatus("مشکل در پخش؛ کمی بعد دوباره تلاش کنید.", true);
        } finally {
            setLoadingState(false);
        }
    };

    const pause = () => {
        audio.pause();
        setPlayingState(false);
    };

    const togglePlay = () => {
        if (!currentEpisode && episodes.length > 0) {
            applyEpisode(episodes[0]);
        }
        if (audio.paused) {
            void safePlay();
        } else {
            pause();
        }
    };

    const openDrawer = () => {
        if (drawer) {
            drawer.classList.add("is-open");
            drawer.setAttribute("aria-hidden", "false");
        }
    };

    const closeDrawer = () => {
        if (drawer) {
            drawer.classList.remove("is-open");
            drawer.setAttribute("aria-hidden", "true");
        }
    };

    const hidePlayer = () => {
        pause();
        closeDrawer();
        root.classList.add("is-hidden");
        persistState();
    };

    const seekToClientX = (clientX, seekBar) => {
        const rect = seekBar.getBoundingClientRect();
        if (rect.width <= 0 || !Number.isFinite(audio.duration) || audio.duration <= 0) {
            return;
        }

        const isRTL =
            document.documentElement.dir === "rtl" ||
            window.getComputedStyle(document.documentElement).direction === "rtl";

        let ratio = (clientX - rect.left) / rect.width;
        if (isRTL) {
            ratio = 1 - ratio; // invert for RTL so right edge is start
        }
        ratio = Math.min(Math.max(ratio, 0), 1);

        audio.currentTime = ratio * audio.duration;
    };

    const bindSeekBar = (seekBar) => {
        let isDragging = false;

        seekBar.addEventListener("click", (event) => {
            seekToClientX(event.clientX, seekBar);
        });

        seekBar.addEventListener("pointerdown", (event) => {
            if (!event.isPrimary) return;
            event.preventDefault();
            isDragging = true;
            seekBar.setPointerCapture(event.pointerId);
            seekToClientX(event.clientX, seekBar);
        });

        seekBar.addEventListener("pointermove", (event) => {
            if (!isDragging) return;
            seekToClientX(event.clientX, seekBar);
        });

        seekBar.addEventListener("pointerup", (event) => {
            isDragging = false;
            if (seekBar.hasPointerCapture(event.pointerId)) {
                seekBar.releasePointerCapture(event.pointerId);
            }
        });

        seekBar.addEventListener("pointercancel", (event) => {
            isDragging = false;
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
            audio.currentTime = Math.min(Math.max(audio.currentTime + delta, 0), audio.duration);
        });
    };

    seekBars.forEach(bindSeekBar);

    toggleButtons.forEach((btn) => {
        btn.addEventListener("click", (event) => {
            event.stopPropagation();
            togglePlay();
        });
    });

    if (mini) {
        mini.addEventListener("click", (event) => {
            if (event.target.closest(".js-mini-control")) {
                return;
            }
            openDrawer();
        });
        mini.addEventListener("keydown", (event) => {
            if (event.key === "Enter") {
                openDrawer();
            }
        });
    }

    if (closeBtn) {
        closeBtn.addEventListener("click", closeDrawer);
    }

    if (hideBtn) {
        hideBtn.addEventListener("click", (event) => {
            event.stopPropagation();
            hidePlayer();
        });
    }

    if (drawer) {
        drawer.addEventListener("click", (event) => {
            if (event.target === drawer) {
                closeDrawer();
            }
        });
    }

    if (speedBtn) {
        speedBtn.addEventListener("click", () => {
            speedIndex = (speedIndex + 1) % speedOptions.length;
            audio.playbackRate = speedOptions[speedIndex];
            speedBtn.textContent = `${speedOptions[speedIndex]}x`;
        });
    }

    if (volumeSlider) {
        volumeSlider.addEventListener("input", (event) => {
            const value = Number(event.target.value);
            audio.volume = Number.isFinite(value) ? value : 1;
            if (audio.volume > 0) {
                audio.muted = false;
            }
        });
    }

    if (backwardBtn) {
        backwardBtn.addEventListener("click", () => {
            audio.currentTime = Math.max(audio.currentTime - 15, 0);
        });
    }

    if (forwardBtn) {
        forwardBtn.addEventListener("click", () => {
            if (Number.isFinite(audio.duration)) {
                audio.currentTime = Math.min(audio.currentTime + 15, audio.duration);
            }
        });
    }

    if (shareBtn) {
        shareBtn.addEventListener("click", async () => {
            if (!currentEpisode) return;
            const shareData = {
                title: currentEpisode.title,
                text: currentEpisode.podcast,
                url: currentEpisode.link,
            };
            if (navigator.share) {
                try {
                    await navigator.share(shareData);
                    return;
                } catch (error) {
                    return;
                }
            }
            if (navigator.clipboard) {
                try {
                    await navigator.clipboard.writeText(currentEpisode.link);
                    shareBtn.textContent = "کپی شد";
                    window.setTimeout(() => {
                        shareBtn.textContent = "اشتراک";
                    }, 1200);
                } catch (error) {
                    // Ignore clipboard errors
                }
            }
        });
    }

    const bindEpisodeButtons = () => {
        const buttons = Array.from(document.querySelectorAll(".js-episode-play"));
        buttons.forEach((button) => {
            button.addEventListener("click", (event) => {
                event.preventDefault();
                event.stopPropagation();
                const episodeNode = button.closest("[data-episode]");
                const episode = episodes.find((item) => item.node === episodeNode);
                if (!episode) {
                    return;
                }
                applyEpisode(episode);
                void safePlay();
            });
        });
    };

    bindEpisodeButtons();

    audio.addEventListener("play", () => {
        if (currentEpisode) {
            recordPlay(currentEpisode.id);
        }
    });

    audio.addEventListener("timeupdate", () => {
        updateProgress();
        const now = Date.now();
        if (
            currentEpisode &&
            now - lastSave > 3000 &&
            (!Number.isFinite(audio.duration) || audio.currentTime < audio.duration - 0.8)
        ) {
            lastSave = now;
            localStorage.setItem(storageKey(currentEpisode.id), String(audio.currentTime));
            persistState();
        }
    });

    audio.addEventListener("loadedmetadata", () => {
        if (pendingSeek !== null && Number.isFinite(pendingSeek)) {
            audio.currentTime = pendingSeek;
            pendingSeek = null;
        }
        updateProgress();
    });

    audio.addEventListener("playing", () => {
        setLoadingState(false);
        setPlayingState(true);
        setStatus("");
        persistState();
    });

    audio.addEventListener("loadstart", () => {
        setLoadingState(true);
        setStatus("در حال بارگذاری...", false);
    });

    audio.addEventListener("pause", () => {
        setPlayingState(false);
        persistState();
    });

    let stallTimer = null;
    audio.addEventListener("waiting", () => {
        if (Number.isFinite(audio.duration) && audio.currentTime >= audio.duration - 0.5) {
            return; // نزدیک پایان، ری‌لود نکن
        }
        setLoadingState(true);
        setStatus("در حال بافر...", false);
        if (stallTimer) {
            window.clearTimeout(stallTimer);
        }
        stallTimer = window.setTimeout(() => {
            if (!audio.paused && Number.isFinite(audio.currentTime)) {
                const cur = audio.currentTime;
                audio.load();
                audio.currentTime = cur;
                void safePlay();
            }
        }, 7000);
    });

    audio.addEventListener("canplay", () => {
        setLoadingState(false);
        setStatus("");
        if (stallTimer) {
            window.clearTimeout(stallTimer);
            stallTimer = null;
        }
    });

    audio.addEventListener("error", () => {
        setPlayingState(false);
        setLoadingState(false);
        setStatus("خطا در بارگذاری صدا", true);
    });

    audio.addEventListener("ended", () => {
        if (stallTimer) {
            window.clearTimeout(stallTimer);
            stallTimer = null;
        }
        setPlayingState(false);
        audio.currentTime = 0;
        updateProgress();
        if (currentEpisode) {
            localStorage.removeItem(storageKey(currentEpisode.id));
            persistState();
        }
        setStatus("پخش اپیزود تمام شد.");
    });

    document.addEventListener("keydown", (event) => {
        const tag = event.target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || event.target.isContentEditable) {
            return;
        }
        if (event.code === "Space") {
            event.preventDefault();
            togglePlay();
        }
        if (event.key === "ArrowLeft") {
            audio.currentTime = Math.max(audio.currentTime - 5, 0);
        }
        if (event.key === "ArrowRight") {
            if (Number.isFinite(audio.duration)) {
                audio.currentTime = Math.min(audio.currentTime + 5, audio.duration);
            }
        }
    });

    window.addEventListener("beforeunload", persistState);
    window.addEventListener("pagehide", persistState);

    const restorePlayback = () => {
        const raw = localStorage.getItem(playbackStateKey);
        if (!raw) return false;
        try {
            const data = JSON.parse(raw);
            if (!data || !data.id) return false;
            let episode = episodes.find((item) => item.id === String(data.id));
            if (!episode && data.audio) {
                episode = {
                    id: String(data.id),
                    title: data.title || "",
                    podcast: data.podcast || root.dataset.podcast || "",
                    audio: data.audio,
                    cover: data.cover || "",
                    link: data.link || window.location.href,
                    node: null,
                };
                episodes.unshift(episode);
            }
            if (!episode) return false;
            applyEpisode(episode);
            if (Number.isFinite(data.time)) {
                pendingSeek = data.time;
            }
            if (data.isPlaying) {
                void safePlay();
            }
            return true;
        } catch (error) {
            return false;
        }
    };

    const restored = restorePlayback();
    if (!restored) {
        const lastEpisodeId = localStorage.getItem(lastEpisodeKey);
        if (lastEpisodeId) {
            const lastEpisode = episodes.find((episode) => episode.id === lastEpisodeId);
            if (lastEpisode) {
                applyEpisode(lastEpisode);
            }
        }
    }

    setStatus("");
})();
