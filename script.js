const filterContainer = document.querySelector("#project-filter");
const technologyFilter = document.querySelector("#technology-filter");
const projectSearch = document.querySelector("#project-search");
const resetButton = document.querySelector("#filter-reset");
const filterStatus = document.querySelector("#filter-status");
const projects = document.querySelectorAll(".project[data-technologies]");

function normalizeSearch(text) {
  return text.toLocaleLowerCase("de-CH")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

// Capture project descriptions before external GitHub data is loaded.
const projectIndex = Array.from(projects, function (project) {
  const description = Array.from(project.querySelectorAll("h3, .technology-list, .project-details, :scope > p"))
    .map(element => element.textContent).join(" ");
  return {
    element: project,
    technologies: project.dataset.technologies.split(" "),
    text: normalizeSearch(description)
  };
});

function filterProjects() {
  const selectedTechnology = technologyFilter.value;
  const terms = normalizeSearch(projectSearch.value.trim()).split(/\s+/).filter(Boolean);
  let visibleProjects = 0;

  projectIndex.forEach(function (project) {
    const technologyMatches = selectedTechnology === "all" ||
      project.technologies.includes(selectedTechnology);
    const searchMatches = terms.every(term => project.text.includes(term));
    const matches = technologyMatches && searchMatches;
    project.element.hidden = !matches;
    if (matches) visibleProjects += 1;
  });

  filterStatus.textContent = visibleProjects === 0
    ? "Keine passenden Projekte gefunden. Ändere die Suche oder setze die Filter zurück."
    : visibleProjects + " von " + projects.length + " Projekten angezeigt";
}

technologyFilter.addEventListener("change", filterProjects);
projectSearch.addEventListener("input", filterProjects);
resetButton.addEventListener("click", function () {
  technologyFilter.value = "all";
  projectSearch.value = "";
  filterProjects();
  projectSearch.focus();
});

filterProjects();
filterContainer.hidden = false;
