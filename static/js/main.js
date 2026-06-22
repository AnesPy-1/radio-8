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
        
        // Support for RTL layouts
        const isRTL = document.documentElement.dir === 'rtl' || 
                     window.getComputedStyle(document.documentElement).direction === 'rtl';
        
        let ratio;
        if (isRTL) {
            ratio = (rect.right - clientX) / rect.width;
        } else {
            ratio = (clientX - rect.left) / rect.width;
        }
        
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
        
        // Support for RTL layouts
        const isRTL = document.documentElement.dir === 'rtl' || 
                     window.getComputedStyle(document.documentElement).direction === 'rtl';
        
        let delta;
        if (isRTL) {
            // For RTL: negative movement = forward in time
            delta = (seekStartX - event.clientX) / rect.width;
        } else {
            // For LTR: positive movement = forward in time
            delta = (event.clientX - seekStartX) / rect.width;
        }
        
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

const formatDates = (nodes) => {
    const dateNodes = Array.from(nodes || []);
    if (dateNodes.length === 0) {
        return;
    }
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
};

formatDates(document.querySelectorAll(".js-date"));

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

const getCookie = (name) => {
    const value = document.cookie
        .split(";")
        .map((cookie) => cookie.trim())
        .find((cookie) => cookie.startsWith(`${name}=`));
    if (!value) return null;
    return decodeURIComponent(value.split("=").slice(1).join("="));
};

const commentForms = Array.from(document.querySelectorAll(".js-comment-form"));
if (commentForms.length > 0) {
    commentForms.forEach((form) => {
        form.addEventListener("submit", (event) => {
            event.preventDefault();
            const submitBtn = form.querySelector('[type="submit"]');
            const note = form.querySelector(".js-comment-note");
            let list = document.querySelector("#comment-list");
            const url = form.getAttribute("action") || window.location.href;
            const formData = new FormData(form);
            const csrfToken = getCookie("csrftoken");

            if (submitBtn) {
                submitBtn.disabled = true;
            }
            if (note) {
                note.textContent = "در حال ارسال...";
            }

            fetch(url, {
                method: "POST",
                headers: {
                    ...(csrfToken ? { "X-CSRFToken": csrfToken } : {}),
                    "X-Requested-With": "XMLHttpRequest",
                },
                body: formData,
                credentials: "same-origin",
            })
                .then((res) => res.json())
                .then((data) => {
                    if (!data || !data.success) {
                        throw data;
                    }
                    if (!list) {
                        const wrapper = form.closest(".comments");
                        list = document.createElement("ul");
                        list.id = "comment-list";
                        list.className = "comment-list";
                        if (wrapper) {
                            const emptyState = wrapper.querySelector(".comment__empty");
                            if (emptyState) emptyState.remove();
                            const formCard = wrapper.querySelector(".comment__form-card");
                            wrapper.insertBefore(list, formCard);
                        }
                    }
                    if (list && data.html) {
                        list.insertAdjacentHTML("afterbegin", data.html);
                        const newest = list.querySelector(".comment");
                        if (newest) {
                            formatDates(newest.querySelectorAll(".js-date"));
                            const delBtn = newest.querySelector(".js-comment-delete");
                            if (delBtn) {
                                attachDeleteHandler(delBtn);
                            }
                        }
                    }
                    if (data.count !== undefined) {
                        const countNode = document.querySelector(".js-comment-count");
                        if (countNode) {
                            countNode.textContent = `${data.count} نظر`;
                        }
                    }
                    form.reset();
                    if (note) {
                        note.textContent = "دیدگاه شما منتشر شد.";
                    }
                })
                .catch((err) => {
                    if (note) {
                        note.textContent = err && err.errors ? "لطفاً خطاها را بررسی کنید." : "ارسال ناموفق بود.";
                    }
                })
                .finally(() => {
                    if (submitBtn) {
                        submitBtn.disabled = false;
                    }
                });
        });
    });
}

const attachDeleteHandler = (btn) => {
    if (!btn || btn.dataset.bound === "1") return;
    btn.dataset.bound = "1";
    btn.addEventListener("click", () => {
        const url = btn.dataset.deleteUrl;
        const item = btn.closest(".comment");
        const csrfToken = getCookie("csrftoken");
        if (!url || !item) return;

        btn.disabled = true;
        fetch(url, {
            method: "POST",
            headers: {
                ...(csrfToken ? { "X-CSRFToken": csrfToken } : {}),
                "X-Requested-With": "XMLHttpRequest",
            },
            credentials: "same-origin",
        })
            .then((res) => res.json())
            .then((data) => {
                if (!data || !data.success) {
                    throw data;
                }
                item.remove();
                const countNode = document.querySelector(".js-comment-count");
                if (countNode) {
                    const current = Number(countNode.textContent.replace(/\D/g, "")) || 1;
                    const next = Math.max(current - 1, 0);
                    countNode.textContent = `${next} نظر`;
                }
            })
            .catch(() => {
                btn.disabled = false;
            });
    });
};

document.querySelectorAll(".js-comment-delete").forEach(attachDeleteHandler);

const ratingModal = document.querySelector(".js-rating-modal");
const ratingOpen = document.querySelector(".js-open-rating");
if (ratingModal && ratingOpen) {
    const closeButtons = Array.from(ratingModal.querySelectorAll(".js-rating-close"));
    const submitBtn = ratingModal.querySelector(".js-rating-submit");
    const note = ratingModal.querySelector(".js-rating-note");
    const stars = Array.from(ratingModal.querySelectorAll(".js-rating-star"));
    const summaryAvg = document.querySelector(".js-rating-average");
    const summaryCount = document.querySelector(".js-rating-count");
    const rateUrl = ratingModal.dataset.rateUrl || ratingOpen.dataset.rateUrl;
    let selectedScore = 5;

    const setScore = (score) => {
        selectedScore = score;
        stars.forEach((star) => {
            const value = Number(star.dataset.score);
            star.classList.toggle("is-active", value <= score);
        });
    };

    setScore(5);

    const openModal = () => {
        ratingModal.classList.add("is-open");
        ratingModal.setAttribute("aria-hidden", "false");
    };

    const closeModal = () => {
        ratingModal.classList.remove("is-open");
        ratingModal.setAttribute("aria-hidden", "true");
    };

    ratingOpen.addEventListener("click", openModal);
    closeButtons.forEach((btn) => btn.addEventListener("click", closeModal));
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            closeModal();
        }
    });

    stars.forEach((star) => {
        star.addEventListener("click", () => {
            const value = Number(star.dataset.score);
            if (Number.isInteger(value)) {
                setScore(value);
            }
        });
    });

    if (submitBtn) {
        submitBtn.addEventListener("click", () => {
            if (!rateUrl) return;
            const csrfToken = getCookie("csrftoken");
            const formData = new FormData();
            formData.append("score", String(selectedScore));
            submitBtn.disabled = true;
            if (note) {
                note.textContent = "در حال ثبت...";
            }
            fetch(rateUrl, {
                method: "POST",
                headers: {
                    ...(csrfToken ? { "X-CSRFToken": csrfToken } : {}),
                    "X-Requested-With": "XMLHttpRequest",
                },
                body: formData,
                credentials: "same-origin",
            })
                .then((res) => res.json())
                .then((data) => {
                    if (!data || !data.success) {
                        throw data;
                    }
                    if (summaryAvg) {
                        summaryAvg.textContent = data.average;
                    }
                    if (summaryCount) {
                        summaryCount.textContent = `${data.count} رای`;
                    }
                    if (note) {
                        note.textContent = "ممنون! امتیاز شما ثبت شد.";
                    }
                    setTimeout(closeModal, 500);
                })
                .catch((err) => {
                    if (note) {
                        note.textContent = (err && err.error) || "خطا در ثبت امتیاز";
                    }
                })
                .finally(() => {
                    submitBtn.disabled = false;
                });
        });
    }
}

// Render rating stars with minimum 3 stars
const ratingStarsContainers = document.querySelectorAll(".js-rating-stars");
ratingStarsContainers.forEach((container) => {
    const ratingCard = container.closest(".rating-card");
    if (!ratingCard) return;
    
    const ratingValue = parseFloat(ratingCard.dataset.rating) || 0;
    // Ensure minimum rating is 3
    const displayRating = Math.max(ratingValue, 3);
    const maxStars = 5;
    
    // Clear existing stars
    container.innerHTML = "";
    
    // Create 5 stars with partial fill support
    for (let i = 1; i <= maxStars; i++) {
        const star = document.createElement("span");
        star.className = "rating-star";
        
        if (i <= displayRating) {
            // Full star
            if (i <= Math.floor(displayRating)) {
                // No class needed for full star
            } else {
                // Half star
                star.classList.add("rating-star--half");
            }
        } else {
            // Empty star
            star.classList.add("rating-star--empty");
        }
        
        container.appendChild(star);
    }
    
    // Add rating text next to stars
    const textSpan = document.createElement("span");
    textSpan.className = "rating-text";
    textSpan.textContent = `${displayRating.toFixed(1)} از 5`;
    container.parentElement.insertBefore(textSpan, container.nextSibling);
});

const copyButtons = Array.from(document.querySelectorAll(".js-copy-card"));
if (copyButtons.length > 0) {
    copyButtons.forEach((btn) => {
        btn.addEventListener("click", async () => {
            const targetSelector = btn.dataset.target;
            const target = targetSelector ? document.querySelector(targetSelector) : null;
            const hint = btn.parentElement ? btn.parentElement.querySelector(".js-copy-hint") : null;
            const text = target ? target.textContent.trim() : "";
            if (!text) return;
            try {
                await navigator.clipboard.writeText(text);
                if (hint) hint.textContent = "کپی شد";
            } catch (err) {
                if (hint) hint.textContent = "کپی نشد";
            }
        });
    });
}
const mobileMenuToggle = document.querySelector(".js-navbar-toggle");
const mobileMenu = document.querySelector(".js-mobile-menu");
const mobileMenuClose = document.querySelector(".js-mobile-menu-close");
const mobileMenuBackdrop = document.querySelector(".js-mobile-menu-backdrop");
const mobileMenuPanel = mobileMenu ? mobileMenu.querySelector(".navbar__mobile-panel") : null;
const mobileMenuLinks = mobileMenu ? Array.from(mobileMenu.querySelectorAll(".navbar__mobile-nav .navbar__link")) : [];

if (mobileMenu && mobileMenuToggle) {
    let isMobileMenuOpen = false;

    const setMobileMenuState = (nextState) => {
        if (isMobileMenuOpen === nextState) return;
        isMobileMenuOpen = nextState;
        mobileMenu.classList.toggle("is-open", nextState);
        mobileMenu.setAttribute("aria-hidden", nextState ? "false" : "true");
        mobileMenuToggle.setAttribute("aria-expanded", nextState ? "true" : "false");
        mobileMenuToggle.classList.toggle("is-active", nextState);
        document.body.classList.toggle("scroll-lock", nextState);
        if (nextState && mobileMenuPanel) {
            mobileMenuPanel.focus({ preventScroll: true });
        }
    };

    const closeMobileMenu = () => setMobileMenuState(false);
    const toggleMobileMenu = () => setMobileMenuState(!isMobileMenuOpen);

    mobileMenuToggle.addEventListener("click", toggleMobileMenu);
    mobileMenuClose?.addEventListener("click", closeMobileMenu);
    mobileMenuBackdrop?.addEventListener("click", closeMobileMenu);
    mobileMenuLinks.forEach((link) => link.addEventListener("click", closeMobileMenu));
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && isMobileMenuOpen) {
            closeMobileMenu();
        }
    });
}

const welcomeModal = document.querySelector(".js-welcome-modal");
const shouldShowWelcomePopup = (document.body?.dataset.welcomePopup || "").toLowerCase() === "true";

if (welcomeModal && shouldShowWelcomePopup) {
    const closeButtons = Array.from(welcomeModal.querySelectorAll(".js-welcome-close"));
    const linkButtons = Array.from(welcomeModal.querySelectorAll(".js-welcome-link"));
    const userNameNode = welcomeModal.querySelector(".js-eitaa-user-name");
    const eitaaUserName = window.Radio8MiniApp?.getUserDisplayName?.();

    if (userNameNode && eitaaUserName) {
        userNameNode.textContent = eitaaUserName;
    }

    const openWelcomeModal = () => {
        welcomeModal.classList.add("is-open");
        welcomeModal.setAttribute("aria-hidden", "false");
        document.body.classList.add("scroll-lock");
    };

    const closeWelcomeModal = () => {
        welcomeModal.classList.remove("is-open");
        welcomeModal.setAttribute("aria-hidden", "true");
        document.body.classList.remove("scroll-lock");
    };

    closeButtons.forEach((button) => {
        button.addEventListener("click", closeWelcomeModal);
    });

    linkButtons.forEach((button) => {
        button.addEventListener("click", () => {
            const url = button.dataset.url;
            if (!url) {
                return;
            }
            if (window.Radio8MiniApp?.openLink) {
                window.Radio8MiniApp.openLink(url);
                return;
            }
            window.open(url, "_blank", "noopener");
        });
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && welcomeModal.classList.contains("is-open")) {
            closeWelcomeModal();
        }
    });

    openWelcomeModal();
}

