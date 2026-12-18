# Sefin Azou – Webportfolio

Einzelarbeit im Modul Web Engineering, Berner Fachhochschule.

## Website

https://azous1.github.io/Portfolio-page/

## Funktionen

- Persönliches Profil und zwei Projektbeschreibungen
- Responsive Gestaltung mit CSS Grid, Flexbox und Media Queries
- Projektsuche und Technologiefilter mit Ergebniszähler, Leerzustand und Zurücksetzen
- GitHub REST API für Repositorydaten, Sprachen und Commit-Historie
- Kombination von drei API-Antworten im Projektbereich
- Chart.js-Ringdiagramm der Sprachanteile nach Code-Bytes mit gleichwertiger Textliste
- Seitennavigation für jeweils drei Commits anhand des Link-Headers der API
- Cache für bis zu 15 Minuten, im Browser und zusätzlich im Arbeitsspeicher
- Anzeige von Ladezustand, Netzwerkfehlern und Abrufbegrenzungen mit erneutem Versuch
- Hauptinhalte und Quellcode-Link sind auch ohne JavaScript erreichbar

Die GitHub-Daten werden nach Klick auf „GitHub-Daten laden“ im Projekt „Mein Webportfolio“ abgerufen. „Daten aktualisieren“ umgeht den Cache. Öffentliche Daten werden ohne Token geladen. Für den API-Abruf ist eine Internetverbindung notwendig.

## Dateien

- index.html – Inhalte und semantische Seitenstruktur
- styles.css – Gestaltung und responsive Regeln
- script.js – Projektfilter
- github.js – API-Abruf, Cache, Diagramm und Commit-Seitennavigation
- images/grenzgruen.png – Screenshot des GrenzGrün-Prototyps
- vendor/chart.umd.js – lokal eingebundenes Chart.js 4.4.8
- vendor/Chart-LICENSE.md – MIT-Lizenz der Bibliothek
- tests/portfolio.cjs – automatisierte Browserprüfungen mit Playwright

Alle Pfade sind relativ, damit das Portfolio auch im Unterverzeichnis von GitHub Pages funktioniert. Zum lokalen Ansehen kann index.html direkt im Browser geöffnet werden.

## Tests ausführen

Voraussetzungen sind Node.js und npm.

```sh
npm install
npx playwright install chromium
npm test
```

Das Testskript startet und beendet seinen lokalen Webserver selbst. Die Tests ersetzen API-Antworten durch kontrollierte Testdaten. Dadurch bleiben Fehlerfälle und Seitennavigation reproduzierbar und verbrauchen kein API-Kontingent.

22 Browserprüfungen wurden am 18.12.2026 mit Playwright 1.62.1 und Chromium 158 erfolgreich ausgeführt. Abgedeckt sind Filter, Navigation, Bild, Prototyp-Link, API-Daten, Diagramm, Pagination, Cache, Fehler mit erneutem Versuch, Erhalt der Liste bei Seitenfehlern, fehlende Bibliothek, leere Sprachdaten, sichere Textausgabe, ungültiger Cache, blockierter Speicher, Betrieb ohne JavaScript und Layoutbreiten 320, 375, 768, 1024, 1440 und 1920 Pixel.

Die drei echten GitHub-API-Endpunkte wurden separat erfolgreich abgerufen. Die Browserprüfungen sind auf Chromium beschränkt. Der öffentliche Stand wird nach dem abschliessenden Upload nochmals geprüft.

## Bezug zum Unterricht

HTML und semantische Struktur stammen aus dem Einführungsteil. DOM-Manipulation, Ereignisse, CSS Grid, Flexbox und Media Queries greifen „Web und UX“ auf. Die Datenanbindung nutzt die behandelten REST-, GET- und JSON-Konzepte sowie Caching. Die Abschlussfolien „Testing und Abschluss“, insbesondere die Folien 27 und 42–43, bilden die Grundlage für die Browserprüfungen mit Playwright.

## Quellen und Hilfsmittel

- GitHub REST API, Repository-Endpunkte und Sprachdaten – https://docs.github.com/en/rest/repos/repos
- GitHub REST API, Commit-Endpunkte – https://docs.github.com/en/rest/commits/commits
- Chart.js-Dokumentation – https://www.chartjs.org/docs/latest/charts/doughnut.html
- Playwright – https://playwright.dev/docs/library
- GrenzGrün-Prototyp – https://grenzgruendynamicvercel.vercel.app/
- Karteninhalt im Screenshot – https://www.openstreetmap.org/copyright
- BFH-Vorlesungsfolien Web Engineering von Syrian Hadad

ChatGPT wurde zur Unterstützung bei Code, Überarbeitung und Tests eingesetzt. GrenzGrün ist ein Teamprojekt. Die Rolle und der eigene Beitrag werden in der Projektbeschreibung angegeben. Fahrzeugdaten und Ampelpriorisierung des verlinkten Prototyps sind simuliert.

## Screenshot-Ansicht

Der GrenzGrün-Screenshot lässt sich in einem nativen HTML-Dialog vergrössern. Schliessen ist per Button, Escape oder Klick auf den Hintergrund möglich. Der Fokus kehrt zum Bildlink zurück. Ohne JavaScript öffnet der Link die Bilddatei.

Zusätzliche Prüfungen decken die Projektsuche, kombinierte Filter, leere Ergebnisse und das Zurücksetzen ab.
Die Bildansicht wurde zusätzlich mit Tastatur, Escape, Schliessen-Button, Hintergrundklick und bei 320 Pixeln geprüft.
