const filterContainer = document.querySelector("#project-filter");
const technologyFilter = document.querySelector("#technology-filter");
const filterStatus = document.querySelector("#filter-status");
const projects = document.querySelectorAll(".project[data-technologies]");

function filterProjects() {
  const selectedTechnology = technologyFilter.value;
  let visibleProjects = 0;

  projects.forEach(function (project) {
    const technologies = project.dataset.technologies.split(" ");
    const matches =
      selectedTechnology === "all" ||
      technologies.includes(selectedTechnology);

    project.hidden = !matches;

    if (matches) {
      visibleProjects += 1;
    }
  });

  filterStatus.textContent =
    visibleProjects + " von " + projects.length + " Projekten angezeigt";
}

technologyFilter.addEventListener("change", filterProjects);

filterProjects();
filterContainer.hidden = false;