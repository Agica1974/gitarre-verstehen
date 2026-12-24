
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

        function createChordLine(text) {

            const line = document.createElement("div");
            line.className = "takt-line";

            const parts = text.split(/(\[[^\]]+\])/g);
            let pendingChord = "";

            parts.forEach(part => {

                if (part.startsWith("[") && part.endsWith("]")) {

                    pendingChord = part.slice(1, -1);

                } else if (part) {

                    const words = part.match(/\S+\s*|\s+/g) || [];

                    words.forEach(word => {

                        const unit = document.createElement("span");
                        unit.className = "takt-word";

                        const chord = document.createElement("span");
                        chord.className = "takt-chord";
                        chord.textContent = pendingChord;

                        const lyric = document.createElement("span");
                        lyric.className = "takt-text";
                        lyric.textContent = word;

                        unit.append(chord, lyric);
                        line.appendChild(unit);

                        pendingChord = "";

                    });

                }

            });

            return line;

        }
        container.replaceChildren();

        const blocks = lyrics.map(marker => {

            const block = document.createElement("div");
            block.className = "takt-block";

            block.appendChild(createChordLine(marker.note));

            container.appendChild(block);

            return block;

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

            blocks.forEach((block, i) => {

                block.classList.toggle("active", i === index);

            });

            if (index >= 0) {

                const block = blocks[index];

                const top =
                    block.getBoundingClientRect().top -
                    container.getBoundingClientRect().top +
                    container.scrollTop -
                    container.clientHeight / 2 +
                    block.clientHeight / 2;

                container.scrollTo({
                    top: Math.max(0, top),
                    behavior: "smooth"
                });

            }

            activeIndex = index;

        }

        video.addEventListener("timeupdate", updateLyrics);
        video.addEventListener("seeked", updateLyrics);

        video.addEventListener("ended", () => {

            blocks.forEach(block => {
                block.classList.remove("active");
            });

            activeIndex = -1;

        });

        updateLyrics();

    } catch (error) {

        console.error("Von links nach rechts:", error);

        container.textContent =
            "Liedtext konnte nicht geladen werden.";

    }

}

initSyncedLyrics();


// ============================================
// Wir bleiben im Takt – Liedtext und Akkorde
// ============================================

async function initTaktLyrics() {

    const video = document.querySelector(
        "#wir-bleiben-im-takt .practice-video video"
    );

    const container = document.getElementById("taktLyrics");

    if (!video || !container) return;

    try {

        const response = await fetch(
            "lyrics/Wir_bleiben_im_Takt.json"
        );

        if (!response.ok) {
            throw new Error("JSON konnte nicht geladen werden");
        }

        const data = await response.json();

        const lyrics = data.markers
            .filter(marker => marker.type === "Liedtext")
            .sort((a, b) => a.time - b.time);

        container.replaceChildren();

        // Liedzeile mit Akkorden erstellen

        function createChordLine(text) {

            const line = document.createElement("div");
            line.className = "takt-line";

            const parts = text.split(/(\[[^\]]+\])/g);

            let pendingChord = "";

            parts.forEach(part => {

                if (part.startsWith("[") && part.endsWith("]")) {

                    pendingChord = part.slice(1, -1);

                } else if (part) {

                    const words = part.match(/\S+\s*|\s+/g) || [];

                    words.forEach(word => {

                        const unit = document.createElement("span");
                        unit.className = "takt-word";

                        const chord = document.createElement("span");
                        chord.className = "takt-chord";
                        chord.textContent = pendingChord;

                        const lyric = document.createElement("span");
                        lyric.className = "takt-text";
                        lyric.textContent = word;

                        unit.append(chord, lyric);
                        line.appendChild(unit);

                        pendingChord = "";

                    });

                }

            });

            return line;

        }

        // Jeweils zwei Liedzeilen pro Textblock

        const blocks = lyrics.map(marker => {

            const block = document.createElement("div");
            block.className = "takt-block";

            marker.note.split("|").forEach(line => {

                block.appendChild(
                    createChordLine(line.trim())
                );

            });

            container.appendChild(block);

            return block;

        });

        let activeIndex = -1;

        // Synchronisation mit dem Video

        function updateTaktLyrics() {

            const time = video.currentTime;

            let index = -1;

            for (let i = 0; i < lyrics.length; i++) {

                const start = lyrics[i].time;

                const next = lyrics[i + 1]?.time ?? Infinity;

                // Maximal 10 Sekunden pro Textblock.
                // Längere Instrumentalpausen bleiben frei.

                const end = (start >= 191 && start < 192)
                ? next
                : Math.min(next, start + 10);

                if (time >= start && time < end) {

                    index = i;
                    break;

                }

            }

            if (index === activeIndex) return;

            blocks.forEach((block, i) => {

                block.classList.toggle(
                    "active",
                    i === index
                );

            });

            // Aktiven Textblock mittig anzeigen

            if (index >= 0) {

                const block = blocks[index];

                const top =
                    block.getBoundingClientRect().top -
                    container.getBoundingClientRect().top +
                    container.scrollTop -
                    container.clientHeight / 2 +
                    block.clientHeight / 2;

                container.scrollTo({
                    top: Math.max(0, top),
                    behavior: "smooth"
                });

            }

            activeIndex = index;

        }

        video.addEventListener(
            "timeupdate",
            updateTaktLyrics
        );

        video.addEventListener(
            "seeked",
            updateTaktLyrics
        );

        video.addEventListener("ended", () => {

            blocks.forEach(block => {
                block.classList.remove("active");
            });

            activeIndex = -1;

        });

        updateTaktLyrics();

    } catch (error) {

        console.error("Wir bleiben im Takt:", error);

        container.textContent =
            "Liedtext konnte nicht geladen werden.";

    }

}

initTaktLyrics();

// Automatisch zum geöffneten rechtlichen Bereich scrollen

document.querySelectorAll("details.legal").forEach(details => {

    details.addEventListener("toggle", () => {

        if (details.open) {

            requestAnimationFrame(() => {

                details.scrollIntoView({
                    behavior: "smooth",
                    block: "start"
                });

            });

        }

    });

});

// ============================================
// Eins und drei – Liedtext und Akkorde
// ============================================

async function initEinsLyrics() {

    const video = document.querySelector(
        "#eins_und_drei .practice-video video"
    );

    const container = document.getElementById("einsLyrics");

    if (!video || !container) return;

    try {

        const response = await fetch(
            "lyrics/eins_und_drei.json"
        );

        if (!response.ok) {
            throw new Error("JSON konnte nicht geladen werden");
        }

        const data = await response.json();

        const lyrics = data.markers
            .filter(marker => marker.type === "Liedtext")
            .sort((a, b) => a.time - b.time);

        container.replaceChildren();

        function createChordLine(text) {

            const line = document.createElement("div");
            line.className = "takt-line";

            const parts = text.split(/(\[[^\]]+\])/g);

            let pendingChord = "";

            parts.forEach(part => {

                if (part.startsWith("[") && part.endsWith("]")) {

                    pendingChord = part.slice(1, -1);

                } else if (part) {

                    const words = part.match(/\S+\s*|\s+/g) || [];

                    words.forEach(word => {

                        const unit = document.createElement("span");
                        unit.className = "takt-word";

                        const chord = document.createElement("span");
                        chord.className = "takt-chord";
                        chord.textContent = pendingChord;

                        const lyric = document.createElement("span");
                        lyric.className = "takt-text";
                        lyric.textContent = word;

                        unit.append(chord, lyric);
                        line.appendChild(unit);

                        pendingChord = "";

                    });

                }

            });

            return line;

        }

        const blocks = lyrics.map(marker => {

            const block = document.createElement("div");
            block.className = "takt-block";

            marker.note.split("|").forEach(line => {
                block.appendChild(
                    createChordLine(line.trim())
                );
            });

            container.appendChild(block);

            return block;

        });

        let activeIndex = -1;

        function updateEinsLyrics() {

            const time = video.currentTime;
            let index = -1;

            for (let i = 0; i < lyrics.length; i++) {

                const start = lyrics[i].time;
                const next = lyrics[i + 1]?.time ?? Infinity;
                const end = Math.min(next, start + 8);

                if (time >= start && time < end) {

                    index = i;
                    break;

                }

            }

            if (index === activeIndex) return;

            blocks.forEach((block, i) => {
                block.classList.toggle("active", i === index);
            });

            if (index >= 0) {

                const block = blocks[index];

                const top =
                    block.getBoundingClientRect().top -
                    container.getBoundingClientRect().top +
                    container.scrollTop -
                    container.clientHeight / 2 +
                    block.clientHeight / 2;

                container.scrollTo({
                    top: Math.max(0, top),
                    behavior: "smooth"
                });

            }

            activeIndex = index;

        }

        video.addEventListener("timeupdate", updateEinsLyrics);
        video.addEventListener("seeked", updateEinsLyrics);

        video.addEventListener("ended", () => {

            blocks.forEach(block => {
                block.classList.remove("active");
            });

            activeIndex = -1;

        });

        updateEinsLyrics();

    } catch (error) {

        console.error("Eins und drei:", error);

        container.textContent =
            "Liedtext konnte nicht geladen werden.";

    }

}

initEinsLyrics();