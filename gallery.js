(function () {
  "use strict";
  const opener = document.querySelector("#screenshot-open");
  const dialog = document.querySelector("#screenshot-dialog");
  const closeButton = document.querySelector("#screenshot-close");
  if (typeof dialog.showModal !== "function") return;

  opener.setAttribute("aria-haspopup", "dialog");
  opener.addEventListener("click", function (event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    dialog.showModal();
  });
  closeButton.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", function (event) {
    const bounds = dialog.getBoundingClientRect();
    const outside = event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom;
    if (event.target === dialog && outside) dialog.close();
  });
  dialog.addEventListener("close", () => opener.focus());
})();
