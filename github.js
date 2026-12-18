(function () {
  "use strict";

  const apiBase = "https://api.github.com/repos/azous1/Portfolio-page";
  const repositoryUrl = "https://github.com/azous1/Portfolio-page";
  const cacheDuration = 15 * 60 * 1000;
  const cachePrefix = "sefin-portfolio-github-v1:";
  const pageSize = 3;
  const memoryCache = new Map();
  const loadButton = document.querySelector("#github-load");
  const status = document.querySelector("#github-status");
  const results = document.querySelector("#github-results");
  const previousButton = document.querySelector("#commits-previous");
  const nextButton = document.querySelector("#commits-next");
  let currentPage = 1;
  let hasNextPage = false;
  let loaded = false;
  let chart;

  function readCache(url, validate) {
    try {
      const entry = memoryCache.get(url) ||
        JSON.parse(localStorage.getItem(cachePrefix + url));
      if (entry && Number.isFinite(entry.savedAt) &&
          Date.now() >= entry.savedAt &&
          Date.now() - entry.savedAt < cacheDuration &&
          typeof entry.hasNext === "boolean" && validate(entry.data)) {
        return { ...entry, cached: true };
      }
    } catch {
      // The API remains usable when browser storage is unavailable.
    }
    return null;
  }

  function saveCache(url, entry) {
    memoryCache.set(url, entry);
    try {
      localStorage.setItem(cachePrefix + url, JSON.stringify(entry));
    } catch {
      // In-memory caching still works when persistent storage is blocked.
    }
  }

  async function request(path, validate, refresh = false) {
    const url = apiBase + path;
    const cached = refresh ? null : readCache(url, validate);
    if (cached) return cached;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(url, {
        headers: { Accept: "application/vnd.github+json" },
        signal: controller.signal
      });
      if (response.status === 403 || response.status === 429) {
        throw new Error("GitHub begrenzt oder verweigert den Abruf. Bitte versuche es später erneut.");
      }
      if (!response.ok) {
        throw new Error("GitHub-Daten sind gerade nicht verfügbar (HTTP " + response.status + ").");
      }
      const data = await response.json();
      if (!validate(data)) {
        throw new Error("GitHub hat unerwartete Daten zurückgegeben.");
      }
      const entry = {
        data,
        hasNext: /rel="next"/.test(response.headers.get("Link") || ""),
        savedAt: Date.now()
      };
      saveCache(url, entry);
      return { ...entry, cached: false };
    } catch (error) {
      if (error.name === "AbortError") {
        throw new Error("Der Abruf dauert zu lange. Bitte versuche es erneut.");
      }
      if (error instanceof TypeError) {
        throw new Error("GitHub ist nicht erreichbar. Prüfe deine Verbindung und versuche es erneut.");
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  function validRepository(data) {
    return data && data.full_name === "azous1/Portfolio-page" &&
      typeof data.default_branch === "string" &&
      typeof data.pushed_at === "string";
  }

  function validLanguages(data) {
    return data && typeof data === "object" && !Array.isArray(data) &&
      Object.values(data).every(value => Number.isFinite(value) && value >= 0);
  }

  function validCommits(data) {
    return Array.isArray(data) && data.every(item =>
      /^[a-f0-9]{40}$/i.test(item.sha) && item.commit &&
      typeof item.commit.message === "string" &&
      item.commit.author && typeof item.commit.author.date === "string"
    );
  }

  function formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Datum nicht verfügbar";
    return new Intl.DateTimeFormat("de-CH", {
      dateStyle: "medium", timeZone: "Europe/Zurich"
    }).format(date);
  }

  function setStatus(message, error = false) {
    status.textContent = message;
    status.dataset.error = String(error);
  }

  function setBusy(busy) {
    results.setAttribute("aria-busy", String(busy));
    loadButton.disabled = busy;
    previousButton.disabled = busy || currentPage <= 1;
    nextButton.disabled = busy || !hasNextPage;
  }

  function showLanguages(languages) {
    const entries = Object.entries(languages)
      .filter(([, bytes]) => bytes > 0)
      .sort((first, second) => second[1] - first[1]);
    const total = entries.reduce((sum, [, bytes]) => sum + bytes, 0);
    const list = document.querySelector("#language-list");
    const chartContainer = document.querySelector("#language-chart-container");
    list.replaceChildren();
    if (chart) {
      chart.destroy();
      chart = null;
    }
    chartContainer.hidden = true;

    if (total === 0) {
      const item = document.createElement("li");
      item.textContent = "GitHub hat noch keine Sprachdaten erfasst.";
      list.append(item);
      return;
    }

    entries.forEach(([name, bytes]) => {
      const item = document.createElement("li");
      const percentage = (bytes / total * 100).toLocaleString("de-CH", {
        minimumFractionDigits: 1, maximumFractionDigits: 1
      });
      item.textContent = name + " · " + percentage + " %";
      list.append(item);
    });

    if (typeof Chart !== "function") return;
    chartContainer.hidden = false;
    try {
      chart = new Chart(document.querySelector("#language-chart"), {
        type: "doughnut",
        data: {
          labels: entries.map(([name]) => name),
          datasets: [{
            data: entries.map(([, bytes]) => bytes),
            backgroundColor: ["#14543d", "#4f7f65", "#c69b50", "#628299", "#976b82", "#8b915e"],
            borderWidth: 2,
            borderColor: "#ffffff"
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label(context) {
                  return context.label + ": " +
                    (context.raw / total * 100).toLocaleString("de-CH", {
                      maximumFractionDigits: 1
                    }) + " %";
                }
              }
            }
          }
        }
      });
    } catch {
      chartContainer.hidden = true;
      // The text list provides the same information if chart rendering fails.
    }
  }

  function showCommits(response, page) {
    const list = document.querySelector("#commit-list");
    list.replaceChildren();
    response.data.forEach(item => {
      const row = document.createElement("li");
      const link = document.createElement("a");
      link.href = repositoryUrl + "/commit/" + item.sha;
      link.textContent = item.commit.message.split("\n")[0];
      const time = document.createElement("time");
      const date = new Date(item.commit.author.date);
      if (!Number.isNaN(date.getTime())) time.dateTime = date.toISOString();
      time.textContent = formatDate(item.commit.author.date);
      row.append(link, time);
      list.append(row);
    });
    if (response.data.length === 0) {
      const row = document.createElement("li");
      row.textContent = "Keine Änderungen auf dieser Seite vorhanden.";
      list.append(row);
    }
    currentPage = page;
    hasNextPage = response.hasNext;
    document.querySelector("#commit-page").textContent = "Seite " + page;
  }

  function showSource(responses) {
    const oldest = Math.min(...responses.map(response => response.savedAt));
    const time = new Intl.DateTimeFormat("de-CH", {
      dateStyle: "short", timeStyle: "short", timeZone: "Europe/Zurich"
    }).format(oldest);
    const cached = responses.some(response => response.cached);
    document.querySelector("#github-source").textContent =
      "Quelle: GitHub REST API · Datenstand " + time +
      (cached ? " · teilweise oder vollständig aus dem Browser-Cache." : ".") +
      " Antworten werden bis zu 15 Minuten zwischengespeichert.";
  }

  function commitsPath(page) {
    return "/commits?per_page=" + pageSize + "&page=" + page;
  }

  async function loadRepository() {
    setBusy(true);
    setStatus("GitHub-Daten werden geladen …");
    try {
      const [repository, languages, commits] = await Promise.all([
        request("", validRepository, loaded),
        request("/languages", validLanguages, loaded),
        request(commitsPath(1), validCommits, loaded)
      ]);
      document.querySelector("#repo-name").textContent = repository.data.full_name;
      document.querySelector("#repo-branch").textContent = repository.data.default_branch;
      document.querySelector("#repo-updated").textContent = formatDate(repository.data.pushed_at);
      results.hidden = false;
      showLanguages(languages.data);
      showCommits(commits, 1);
      showSource([repository, languages, commits]);
      loaded = true;
      loadButton.textContent = "Daten aktualisieren";
      setStatus("GitHub-Daten geladen.");
    } catch (error) {
      setStatus(error.message, true);
    } finally {
      setBusy(false);
    }
  }

  async function changeCommitPage(page) {
    setBusy(true);
    setStatus("Änderungen werden geladen …");
    try {
      const response = await request(commitsPath(page), validCommits);
      showCommits(response, page);
      setStatus("Änderungen auf Seite " + page + " geladen" +
        (response.cached ? " (aus dem Cache)." : "."));
    } catch (error) {
      setStatus(error.message, true);
    } finally {
      setBusy(false);
    }
  }

  loadButton.addEventListener("click", loadRepository);
  previousButton.addEventListener("click", () => changeCommitPage(currentPage - 1));
  nextButton.addEventListener("click", () => changeCommitPage(currentPage + 1));
  loadButton.hidden = false;
})();
