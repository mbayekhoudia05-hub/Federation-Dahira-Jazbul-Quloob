(() => {
  const installButton = document.getElementById("pwaInstallBtn");
  let installPrompt = null;

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(error => {
        console.warn("Installation hors ligne indisponible :", error);
      });
    });
  }

  const isAppleMobile = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  if (!installButton) return;
  if (isStandalone) {
    installButton.textContent = "Application installée";
    installButton.disabled = true;
  }

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
    installButton.hidden = false;
  });

  installButton.addEventListener("click", async () => {
    if (isStandalone) return;
    if (installPrompt) {
      installPrompt.prompt();
      await installPrompt.userChoice;
      installPrompt = null;
      return;
    }
    if (isAppleMobile) {
      alert("Pour installer la Fédération sur iPhone :\n1. Ouvrez ce site dans Safari.\n2. Touchez le bouton Partager.\n3. Choisissez « Sur l’écran d’accueil ».\n4. Touchez « Ajouter ».");
    } else {
      alert("Pour installer la Fédération : ouvrez le menu de votre navigateur (⋮), puis choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».");
    }
  });

  window.addEventListener("appinstalled", () => {
    installButton.textContent = "Application installée";
    installButton.disabled = true;
    installPrompt = null;
  });
})();