const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const apiBase = "https://api.github.com/repos/azous1/Portfolio-page";
const report = [];
const repository = {
  full_name: "azous1/Portfolio-page",
  default_branch: "main",
  pushed_at: "2026-12-18T08:00:00Z"
};
const languages = { HTML: 6000, CSS: 3000, JavaScript: 1000 };
function commit(number, message = "Projektänderung " + number) {
  return {
    sha: number.toString(16).padStart(40, "0"),
    commit: { message, author: { date: "2026-12-18T08:00:00Z" } }
  };
}

async function serve(request, response) {
  const relative = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  const file = path.resolve(root, "." + (relative === "/" ? "/index.html" : relative));
  if (!file.startsWith(root + path.sep)) {
    response.writeHead(403).end();
    return;
  }
  try {
    const content = await fs.readFile(file);
    const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".png": "image/png" };
    response.writeHead(200, { "Content-Type": (types[path.extname(file)] || "application/octet-stream") });
    response.end(content);
  } catch {
    response.writeHead(404).end();
  }
}

async function mockApi(page, options = {}) {
  const calls = [];
  await page.route(apiBase + "**", async route => {
    const url = route.request().url();
    calls.push(url);
    if (options.handler && await options.handler(route, url)) return;
    let data = repository;
    const headers = { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" };
    if (url.includes("/languages")) data = languages;
    if (url.includes("/commits")) {
      const pageNumber = new URL(url).searchParams.get("page");
      data = pageNumber === "1" ? [commit(5), commit(4), commit(3)] : [commit(2), commit(1)];
      if (pageNumber === "1") headers.Link = '<' + apiBase + '/commits?per_page=3&page=2>; rel="next"';
      headers["Access-Control-Expose-Headers"] = "Link";
    }
    await route.fulfill({ status: 200, headers, body: JSON.stringify(data) });
  });
  return calls;
}

async function main() {
  const server = http.createServer((request, response) => {
    serve(request, response).catch(() => response.writeHead(500).end());
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = "http://127.0.0.1:" + server.address().port;
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    async function test(name, run) {
      const context = await browser.newContext();
      try {
        const page = await context.newPage();
        await run(page, context);
        report.push({ name, result: "PASS" });
        console.log("PASS " + name);
      } catch (error) {
        report.push({ name, result: "FAIL", error: error.message });
        console.error("FAIL " + name + "\n" + error.message);
      } finally {
        await context.close();
      }
    }

    await test("Projektfilter und Wiederherstellung aller Projekte", async page => {
      await page.goto(address);
      await page.selectOption("#technology-filter", "leaflet");
      assert.equal(await page.locator(".project:visible").count(), 1);
      assert.match(await page.locator("#filter-status").textContent(), /1 von 2/);
      await page.selectOption("#technology-filter", "all");
      assert.equal(await page.locator(".project:visible").count(), 2);
    });

    await test("Navigation, Bild und aktueller Prototyp-Link", async page => {
      await page.goto(address);
      await page.getByRole("link", { name: "Projekte", exact: true }).click();
      assert.equal(new URL(page.url()).hash, "#projekte");
      await page.locator(".project-figure img").scrollIntoViewIfNeeded();
      await page.waitForFunction(() => document.querySelector(".project-figure img").naturalWidth > 0);
      assert.equal(await page.getByRole("link", { name: "GrenzGrün-Prototyp öffnen" }).getAttribute("href"),
        "https://grenzgruendynamicvercel.vercel.app/");
    });

    await test("Kombinierte API-Daten, Diagramm, Pagination und Cache", async page => {
      const calls = await mockApi(page);
      await page.goto(address);
      assert.equal(calls.length, 0);
      await page.locator("#github-load").click();
      await page.locator("#github-results").waitFor({ state: "visible" });
      assert.match(await page.locator("#repo-name").textContent(), /azous1\/Portfolio-page/);
      assert.match(await page.locator("#language-list").textContent(), /60[.,]0/);
      assert.equal(await page.locator("#commit-list li").count(), 3);
      await page.waitForFunction(() => Chart.getChart("language-chart") !== undefined);
      assert.equal(await page.locator("#commits-previous").isDisabled(), true);
      await page.locator("#commits-next").click();
      await page.waitForFunction(() => document.querySelector("#commit-page").textContent === "Seite 2");
      assert.equal(await page.locator("#commit-list li").count(), 2);
      assert.equal(await page.locator("#commits-next").isDisabled(), true);
      const before = calls.length;
      await page.locator("#commits-previous").click();
      await page.waitForFunction(() => document.querySelector("#commit-page").textContent === "Seite 1");
      assert.equal(calls.length, before);
      await page.reload();
      await page.locator("#github-load").click();
      await page.locator("#github-results").waitFor({ state: "visible" });
      assert.equal(calls.length, before);
      await page.locator("#github-load").click();
      await page.waitForFunction(() => !document.querySelector("#github-load").disabled);
      assert.equal(calls.length, before + 3);
    });

    await test("API-Fehler und erfolgreicher erneuter Versuch", async page => {
      let failing = true;
      await mockApi(page, { handler: async route => {
        if (!failing) return false;
        await route.fulfill({ status: 403, body: "{}", contentType: "application/json" });
        return true;
      } });
      await page.goto(address);
      await page.locator("#github-load").click();
      await page.waitForFunction(() => document.querySelector("#github-status").dataset.error === "true");
      assert.equal(await page.locator("#github-load").isEnabled(), true);
      assert.equal(await page.locator("#github-results").isHidden(), true);
      failing = false;
      await page.locator("#github-load").click();
      await page.locator("#github-results").waitFor({ state: "visible" });
      assert.equal(await page.locator("#github-status").getAttribute("data-error"), "false");
    });

    await test("Fehler auf Folgeseite erhält die bisherige Commit-Liste", async page => {
      await mockApi(page, { handler: async (route, url) => {
        if (!url.includes("page=2")) return false;
        await route.fulfill({ status: 500, body: "{}", contentType: "application/json" });
        return true;
      } });
      await page.goto(address);
      await page.locator("#github-load").click();
      await page.locator("#github-results").waitFor({ state: "visible" });
      const previous = await page.locator("#commit-list").textContent();
      await page.locator("#commits-next").click();
      await page.waitForFunction(() => document.querySelector("#github-status").dataset.error === "true");
      assert.equal(await page.locator("#commit-page").textContent(), "Seite 1");
      assert.equal(await page.locator("#commit-list").textContent(), previous);
      assert.equal(await page.locator("#commits-next").isEnabled(), true);
    });

    await test("Fehlendes Diagrammskript erhält die lesbare Sprachliste", async page => {
      await page.route("**/vendor/chart.umd.js", route => route.abort());
      await mockApi(page);
      await page.goto(address);
      await page.locator("#github-load").click();
      await page.locator("#github-results").waitFor({ state: "visible" });
      assert.equal(await page.locator("#language-list li").count(), 3);
      assert.equal(await page.locator("#language-chart-container").isHidden(), true);
    });

    await test("Leere Sprachdaten und sichere Ausgabe externer Texte", async page => {
      await mockApi(page, { handler: async (route, url) => {
        if (url.endsWith("/languages")) {
          await route.fulfill({ json: {} });
          return true;
        }
        if (url.includes("/commits")) {
          await route.fulfill({ json: [commit(1, '<img src=x onerror="window.injected=true">')] });
          return true;
        }
        return false;
      } });
      await page.goto(address);
      await page.locator("#github-load").click();
      await page.locator("#github-results").waitFor({ state: "visible" });
      assert.match(await page.locator("#language-list").textContent(), /noch keine Sprachdaten/);
      assert.equal(await page.locator("#commit-list img").count(), 0);
      assert.match(await page.locator("#commit-list").textContent(), /<img/);
    });

    await test("Beschädigter oder abgelaufener Cache wird neu geladen", async page => {
      const calls = await mockApi(page);
      await page.goto(address);
      await page.evaluate(apiBase => {
        localStorage.setItem("sefin-portfolio-github-v1:" + apiBase, "broken");
        localStorage.setItem("sefin-portfolio-github-v1:" + apiBase + "/languages", JSON.stringify({
          savedAt: 0, hasNext: false, data: { OLD: 100 }
        }));
      }, apiBase);
      await page.locator("#github-load").click();
      await page.locator("#github-results").waitFor({ state: "visible" });
      assert.equal(calls.length, 3);
      assert.doesNotMatch(await page.locator("#language-list").textContent(), /OLD/);
    });

    await test("Blockierter Browserspeicher verhindert keinen API-Abruf", async page => {
      await page.addInitScript(() => {
        Storage.prototype.getItem = () => { throw new Error("Storage blocked"); };
        Storage.prototype.setItem = () => { throw new Error("Storage blocked"); };
      });
      await mockApi(page);
      await page.goto(address);
      await page.locator("#github-load").click();
      await page.locator("#github-results").waitFor({ state: "visible" });
      assert.equal(await page.locator("#commit-list li").count(), 3);
    });

    await test("Inhalte bleiben ohne JavaScript erreichbar", async (page, context) => {
      const noScriptContext = await browser.newContext({ javaScriptEnabled: false });
      try {
        const noScriptPage = await noScriptContext.newPage();
        await noScriptPage.goto(address);
        assert.equal(await noScriptPage.locator(".project:visible").count(), 2);
        assert.equal(await noScriptPage.locator("#project-filter").isHidden(), true);
        assert.equal(await noScriptPage.locator("#github-load").isHidden(), true);
      } finally {
        await noScriptContext.close();
      }
    });


    await test("Suche ist unabhängig von Grossschreibung und Umlauten", async page => {
      await page.goto(address);
      await page.fill("#project-search", "GRENZGRUN");
      assert.equal(await page.locator(".project:visible").count(), 1);
      assert.equal(await page.locator("#grenzgruen-title").isVisible(), true);
      await page.fill("#project-search", "  ARCHITEKTUR   ");
      assert.equal(await page.locator(".project:visible").count(), 1);
    });

    await test("Suche und Technologie werden kombiniert und zurückgesetzt", async page => {
      await page.goto(address);
      await page.selectOption("#technology-filter", "leaflet");
      await page.fill("#project-search", "webportfolio");
      assert.equal(await page.locator(".project:visible").count(), 0);
      assert.match(await page.locator("#filter-status").textContent(), /Keine passenden Projekte/);
      await page.locator("#filter-reset").click();
      assert.equal(await page.locator(".project:visible").count(), 2);
      assert.equal(await page.inputValue("#project-search"), "");
      assert.equal(await page.inputValue("#technology-filter"), "all");
      assert.equal(await page.locator("#project-search").evaluate(e => document.activeElement === e), true);
    });

    await test("Suche ist nach dem Laden von GitHub-Daten weiterhin stabil", async page => {
      await mockApi(page);
      await page.goto(address);
      await page.locator("#github-load").click();
      await page.locator("#github-results").waitFor({ state: "visible" });
      await page.fill("#project-search", "architektur");
      assert.equal(await page.locator("#grenzgruen-title").isVisible(), true);
      assert.equal(await page.locator("#portfolio-title").isHidden(), true);
    });

    await test("Screenshot-Dialog öffnet per Tastatur und schliesst mit Escape", async page => {
      await page.goto(address);
      await page.locator("#screenshot-open").focus();
      await page.keyboard.press("Enter");
      await page.locator("#screenshot-dialog").waitFor({ state: "visible" });
      assert.equal(await page.locator("#screenshot-close").evaluate(e => e === document.activeElement), true);
      await page.keyboard.press("Escape");
      await page.locator("#screenshot-dialog").waitFor({ state: "hidden" });
      assert.equal(await page.locator("#screenshot-open").evaluate(e => e === document.activeElement), true);
    });

    await test("Screenshot-Dialog schliesst über Button und Hintergrund", async page => {
      await page.goto(address);
      await page.locator("#screenshot-open").click();
      await page.locator("#screenshot-close").click();
      await page.locator("#screenshot-dialog").waitFor({ state: "hidden" });
      await page.locator("#screenshot-open").click();
      await page.mouse.click(1, 1);
      await page.locator("#screenshot-dialog").waitFor({ state: "hidden" });
    });

    await test("Screenshot-Dialog passt auf ein kleines Handy", async page => {
      await page.setViewportSize({ width: 320, height: 700 });
      await page.goto(address);
      await page.locator("#screenshot-open").click();
      const dimensions = await page.locator("#screenshot-dialog").evaluate(e => ({
        width: e.getBoundingClientRect().width,
        content: e.scrollWidth,
        inside: e.clientWidth
      }));
      assert.ok(dimensions.width <= 320);
      assert.ok(dimensions.content <= dimensions.inside + 1);
      await page.locator("#screenshot-close").click();
    });

    for (const width of [320, 375, 768, 1024, 1440, 1920]) {
      await test("Responsive Ansicht mit API-Daten bei " + width + " Pixeln", async page => {
        await page.setViewportSize({ width, height: 900 });
        await mockApi(page);
        await page.goto(address);
        await page.locator("#github-load").click();
        await page.locator("#github-results").waitFor({ state: "visible" });
        await page.waitForFunction(() => Chart.getChart("language-chart") !== undefined);
        const dimensions = await page.evaluate(() => ({
          scroll: document.documentElement.scrollWidth,
          viewport: document.documentElement.clientWidth
        }));
        assert.ok(dimensions.scroll <= dimensions.viewport + 1, JSON.stringify(dimensions));
        if (width <= 768) {
          const columns = await page.locator(".project-details").first().evaluate(element =>
            getComputedStyle(element).gridTemplateColumns.split(" ").length);
          assert.equal(columns, 1);
        }
      });
    }
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
  const failures = report.filter(test => test.result === "FAIL");
  console.log("\n" + (report.length - failures.length) + "/" + report.length + " Tests bestanden.");
  process.exitCode = failures.length ? 1 : 0;
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
