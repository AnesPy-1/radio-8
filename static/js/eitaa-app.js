"use strict";

(function initEitaaMiniApp() {
    // Keep shared handler references on `window` to avoid duplicate bindings across re-inits.
    const STATE_KEY = "__radio8EitaaState";
    const globalState = window[STATE_KEY] || {
        backHandler: null,
    };
    window[STATE_KEY] = globalState;

    const isEitaaWebAppAvailable = () => {
        return Boolean(window.Eitaa && window.Eitaa.WebApp);
    };

    const isBackButtonEnabledForPage = () => {
        const body = document.body;
        if (!body) {
            return true;
        }
        if (body.classList.contains("eitaa-back-disabled")) {
            return false;
        }
        const attr = (body.dataset.eitaaBackButton || "").toLowerCase();
        return attr !== "off" && attr !== "false" && attr !== "0";
    };

    const applyThemeFromEitaa = (themeParams) => {
        if (!themeParams) {
            return;
        }

        const root = document.documentElement;
        const body = document.body;
        if (!root || !body) {
            return;
        }

        const bgColor = themeParams.bg_color || themeParams.secondary_bg_color;
        const textColor = themeParams.text_color;

        if (bgColor) {
            root.style.setProperty("--eitaa-bg-color", bgColor);
            body.style.backgroundColor = "var(--eitaa-bg-color)";
        }

        if (textColor) {
            root.style.setProperty("--eitaa-text-color", textColor);
            body.style.color = "var(--eitaa-text-color)";
        }

        const colorScheme = themeParams.color_scheme;
        if (colorScheme === "dark" || colorScheme === "light") {
            root.setAttribute("data-eitaa-theme", colorScheme);
            body.classList.toggle("theme-dark", colorScheme === "dark");
            body.classList.toggle("theme-light", colorScheme === "light");
        } else if (bgColor) {
            // Fallback when explicit color scheme is not provided.
            const normalized = String(bgColor).toLowerCase();
            const isDark = normalized === "#000000" || normalized === "#1c1c1d" || normalized === "#18222d";
            root.setAttribute("data-eitaa-theme", isDark ? "dark" : "light");
            body.classList.toggle("theme-dark", isDark);
            body.classList.toggle("theme-light", !isDark);
        }
    };

    const setupBackButton = () => {
        if (!isEitaaWebAppAvailable()) {
            return;
        }

        const webApp = Eitaa.WebApp;
        const backButton = webApp.BackButton;
        if (!backButton) {
            return;
        }

        if (!globalState.backHandler) {
            globalState.backHandler = () => {
                const explicitUrl = document.body?.dataset?.eitaaBackUrl;
                if (explicitUrl) {
                    window.location.href = explicitUrl;
                    return;
                }
                if (window.history.length > 1) {
                    window.history.back();
                    return;
                }
                if (isEitaaWebAppAvailable() && typeof Eitaa.WebApp.close === "function") {
                    Eitaa.WebApp.close();
                }
            };
        }

        if (typeof backButton.offClick === "function") {
            // Defensive unbind prevents stacked handlers.
            backButton.offClick(globalState.backHandler);
        }
        if (typeof backButton.onClick === "function") {
            backButton.onClick(globalState.backHandler);
        }

        if (isBackButtonEnabledForPage()) {
            if (typeof backButton.show === "function") {
                backButton.show();
            }
        } else if (typeof backButton.hide === "function") {
            backButton.hide();
        }
    };

    const getUserDisplayName = () => {
        if (!isEitaaWebAppAvailable()) {
            return "";
        }
        const user = Eitaa.WebApp.initDataUnsafe?.user;
        if (!user) {
            return "";
        }
        return [user.first_name, user.last_name].filter(Boolean).join(" ").trim() || user.username || "";
    };

    const openMiniAppLink = (url) => {
        if (!url) {
            return;
        }
        if (!isEitaaWebAppAvailable()) {
            window.open(url, "_blank", "noopener");
            return;
        }

        const webApp = Eitaa.WebApp;
        if (/^https?:\/\/(www\.)?eitaa\.com\//i.test(url) && typeof webApp.openEitaaLink === "function") {
            webApp.openEitaaLink(url);
            return;
        }
        if (typeof webApp.openLink === "function") {
            webApp.openLink(url);
            return;
        }
        window.open(url, "_blank", "noopener");
    };

    const requestFullscreen = () => {
        if (!isEitaaWebAppAvailable()) {
            return;
        }
        const webApp = Eitaa.WebApp;
        if (typeof webApp.expand === "function") {
            webApp.expand();
        }
        if (typeof webApp.requestFullscreen === "function" && !webApp.isFullscreen) {
            try {
                webApp.requestFullscreen();
            } catch (error) {
                // Ignore fullscreen request errors.
            }
        }
    };

    const exitFullscreen = () => {
        if (!isEitaaWebAppAvailable()) {
            return;
        }
        const webApp = Eitaa.WebApp;
        if (typeof webApp.exitFullscreen === "function" && webApp.isFullscreen) {
            try {
                webApp.exitFullscreen();
            } catch (error) {
                // Ignore fullscreen exit errors.
            }
        }
    };

    const init = () => {
        window.Radio8MiniApp = {
            isAvailable: isEitaaWebAppAvailable,
            getUserDisplayName,
            openLink: openMiniAppLink,
            requestFullscreen,
            exitFullscreen,
        };

        if (!isEitaaWebAppAvailable()) {
            return;
        }

        const webApp = Eitaa.WebApp;
        if (typeof webApp.ready === "function") {
            webApp.ready();
        }
        if (typeof webApp.expand === "function") {
            webApp.expand();
        }

        applyThemeFromEitaa(webApp.themeParams || null);
        setupBackButton();
    };

    document.addEventListener("DOMContentLoaded", init);
})();
