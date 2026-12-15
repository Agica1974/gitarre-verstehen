
const statistikURL = "/.netlify/functions/statistik";

function statistikSenden(type, file = null) {
    fetch(statistikURL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ type, file }),
        keepalive: true
    }).catch(() => {
        console.warn("Statistik momentan nicht verfügbar.");
    });
}

// Seitenaufruf erfassen
statistikSenden("pageview");

// PDF-Downloadklicks automatisch erfassen
document.addEventListener("click", (event) => {
    const link = event.target.closest("a[download]");

    if (!link) return;

    const url = new URL(link.href);

    if (url.origin !== window.location.origin) return;
    if (!url.pathname.startsWith("/downloads/")) return;

    const file = url.pathname.split("/").pop();

    if (file.endsWith(".pdf")) {
        statistikSenden("download", file);
    }
});
