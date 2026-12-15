
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

import {
    getAuth,
    signInWithEmailAndPassword,
    onAuthStateChanged,
    signOut,
    setPersistence,
    browserSessionPersistence
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

// Firebase-Konfiguration

const firebaseConfig = {
    apiKey: "AIzaSyCzRKTjSVBmyu4qWJTz1XQrykNCfivDoQ4",
    authDomain: "gitarre-verstehen.firebaseapp.com",
    databaseURL: "https://gitarre-verstehen-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "gitarre-verstehen",
    storageBucket: "gitarre-verstehen.firebasestorage.app",
    messagingSenderId: "461677692268",
    appId: "1:461677692268:web:641de74fde16ab4d20df49"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// HTML-Elemente

const loginPanel = document.getElementById("loginPanel");
const loginForm = document.getElementById("loginForm");
const loginError = document.getElementById("loginError");
const dashboard = document.getElementById("dashboard");

const refreshButton = document.getElementById("refreshButton");
const logoutButton = document.getElementById("logoutButton");
const lastUpdated = document.getElementById("lastUpdated");

let statistics = {};
let selectedPeriod = "month";

// Anmeldung

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    loginError.textContent = "";

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    const button = loginForm.querySelector("button");

    button.disabled = true;

    try {
        await setPersistence(auth, browserSessionPersistence);

        await signInWithEmailAndPassword(
            auth,
            email,
            password
        );

        loginForm.reset();

    } catch (error) {
        loginError.textContent =
            "Anmeldung fehlgeschlagen. Bitte überprüfe deine Zugangsdaten.";
    } finally {
        button.disabled = false;
    }
});

// Anmeldestatus überwachen

onAuthStateChanged(auth, async (user) => {

    if (user) {
        loginPanel.hidden = true;
        dashboard.hidden = true;

        await loadStatistics();

    } else {
        statistics = {};
        loginPanel.hidden = false;
        dashboard.hidden = true;
    }
});

// Abmelden

logoutButton.addEventListener("click", async () => {
    dashboard.hidden = true;
    statistics = {};

    await signOut(auth);
});

// Statistik abrufen

async function loadStatistics() {

    const user = auth.currentUser;

    if (!user) return;

    refreshButton.disabled = true;

    try {
        const token = await user.getIdToken();

        const response = await fetch(
            "/.netlify/functions/statistik-lesen",
            {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`
                },
                cache: "no-store"
            }
        );

        if (response.status === 401 ||
            response.status === 403) {

            await signOut(auth);

            loginError.textContent =
                "Du hast keine Zugriffsberechtigung.";

            return;
        }

        if (!response.ok) {
            throw new Error("Datenabruf fehlgeschlagen");
        }

        const data = await response.json();

        if (auth.currentUser?.uid !== user.uid) return;

        statistics = data;

        renderDashboard();

        loginPanel.hidden = true;
        dashboard.hidden = false;

        lastUpdated.textContent =
            "Zuletzt aktualisiert: " +
            new Date().toLocaleString("de-DE");

    } catch (error) {

        if (dashboard.hidden) {
            loginPanel.hidden = false;
            loginError.textContent =
                "Statistik konnte nicht geladen werden. Bitte erneut versuchen.";
        } else {
            lastUpdated.textContent =
                "Aktualisierung fehlgeschlagen.";
        }

    } finally {
        refreshButton.disabled = false;
    }
}

// Aktualisieren

refreshButton.addEventListener("click", loadStatistics);

// Zeitraum auswählen

document.querySelectorAll("[data-period]").forEach(button => {

    button.addEventListener("click", () => {

        selectedPeriod = button.dataset.period;

        document.querySelectorAll("[data-period]")
            .forEach(item => {
                item.classList.toggle(
                    "active",
                    item === button
                );
            });

        renderDashboard();
    });
});

// Aktuelles Datum in Deutschland

function getToday() {

    return new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Europe/Berlin"
    }).format(new Date());
}

// Daten nach Zeitraum filtern

function getFilteredData() {

    const today = getToday();
    const month = today.slice(0, 7);

    return Object.entries(statistics)
        .filter(([date]) => {

            if (selectedPeriod === "today") {
                return date === today;
            }

            if (selectedPeriod === "month") {
                return date.startsWith(month);
            }

            return true;
        })
        .sort(([a], [b]) => a.localeCompare(b));
}

// Dashboard berechnen

function renderDashboard() {

    const data = getFilteredData();

    let pageviews = 0;
    let downloads = 0;

    const files = {};

    data.forEach(([date, values]) => {

        pageviews += Number(values.seitenaufrufe) || 0;

        Object.entries(values.downloads || {})
            .forEach(([file, count]) => {

                const number = Number(count) || 0;

                downloads += number;

                files[file] = (files[file] || 0) + number;
            });
    });

    document.getElementById("pageviews").textContent =
        pageviews.toLocaleString("de-DE");

    document.getElementById("downloads").textContent =
        downloads.toLocaleString("de-DE");

    renderChart(data);
    renderDownloadList(files);
}

// Balkendiagramm erstellen

function renderChart(data) {

    const chart = document.getElementById("chart");

    chart.replaceChildren();

    if (data.length === 0) {
        chart.textContent = "Noch keine Daten vorhanden.";
        return;
    }

    const maximum = Math.max(
        1,
        ...data.map(([, values]) =>
            Number(values.seitenaufrufe) || 0
        )
    );

    data.forEach(([date, values]) => {

        const count = Number(values.seitenaufrufe) || 0;

        const column = document.createElement("div");
        column.className = "chart-column";

        const value = document.createElement("div");
        value.className = "chart-value";
        value.textContent = count;

        const bar = document.createElement("div");
        bar.className = "chart-bar";

        bar.style.height =
            (count / maximum * 170) + "px";

        bar.title = `${date}: ${count} Seitenaufrufe`;

        const label = document.createElement("div");
        label.className = "chart-label";

        const [year, month, day] = date.split("-");

        label.textContent = `${day}.${month}.`;

        if (selectedPeriod === "all") {
            label.textContent += year.slice(-2);
        }

        column.append(value, bar, label);
        chart.appendChild(column);
    });
}

// Dateinamen lesbar darstellen

function formatFileName(file) {

    if (file.startsWith("begleitbuch-")) {

        return "Begleitbuch " +
            file.replace("begleitbuch-", "")
                .replace("-", "–");
    }

    if (file.startsWith("lektion-")) {

        return "Lektion " +
            file.replace("lektion-", "");
    }

    return file;
}

// Download-Rangliste erstellen

function renderDownloadList(files) {

    const list = document.getElementById("downloadList");

    list.replaceChildren();

    const sorted = Object.entries(files)
        .sort((a, b) => b[1] - a[1]);

    if (sorted.length === 0) {
        list.textContent = "Noch keine Downloads vorhanden.";
        return;
    }

    const maximum = Math.max(1, sorted[0][1]);

    sorted.forEach(([file, count]) => {

        const row = document.createElement("div");
        row.className = "download-row";

        const info = document.createElement("div");
        info.className = "download-info";

        const name = document.createElement("span");
        name.textContent = formatFileName(file);

        const number = document.createElement("span");
        number.className = "download-count";
        number.textContent = count.toLocaleString("de-DE");

        const track = document.createElement("div");
        track.className = "progress-track";

        const fill = document.createElement("div");
        fill.className = "progress-fill";

        fill.style.width =
            (count / maximum * 100) + "%";

        info.append(name, number);
        track.appendChild(fill);

        row.append(info, track);
        list.appendChild(row);
    });
}
