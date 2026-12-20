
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

async function initSyncedLyrics() {
    const video = document.querySelector(
    "#von-links-nach-rechts .practice-video video"
);
    const container = document.getElementById("syncedLyrics");

    if (!video || !container) return;

    try {
        const response = await fetch(
            "lyrics/Von_links_nach_rechts.json"
        );

        if (!response.ok) {
            throw new Error("JSON konnte nicht geladen werden");
        }

        const data = await response.json();

        const lyrics = data.markers
            .filter(marker => marker.type === "Liedtext")
            .sort((a, b) => a.time - b.time);

        container.replaceChildren();

        const lines = lyrics.map(marker => {
            const p = document.createElement("p");
            p.textContent = marker.note;
            container.appendChild(p);
            return p;
        });

        let activeIndex = -1;

        function updateLyrics() {
            const time = video.currentTime;
            let index = -1;

            for (let i = 0; i < lyrics.length; i++) {
                const start = lyrics[i].time;
                const next = lyrics[i + 1]?.time ?? Infinity;
                const end = Math.min(next, start + 7);

                if (time >= start && time < end) {
                    index = i;
                    break;
                }
            }

            if (index === activeIndex) return;

            lines.forEach((line, i) => {
                line.classList.toggle("active", i === index);
            });

            if (index >= 0) {
                container.scrollTo({
                    top: lines[index].offsetTop
                        - container.offsetTop
                        - container.clientHeight / 2
                        + lines[index].clientHeight / 2,
                    behavior: "smooth"
                });
            }

            activeIndex = index;
        }

        video.addEventListener("timeupdate", updateLyrics);
        video.addEventListener("seeked", updateLyrics);
        video.addEventListener("ended", () => {
            lines.forEach(line => line.classList.remove("active"));
            activeIndex = -1;
        });

        updateLyrics();

    } catch (error) {
        console.error(error);
        container.textContent = "Liedtext konnte nicht geladen werden.";
    }
}

initSyncedLyrics();