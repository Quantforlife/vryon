export function createInfoDialog(): () => void {
  const dialog = document.createElement("dialog");
  dialog.className = "info-dialog";
  dialog.setAttribute("aria-labelledby", "info-dialog-title");

  const heading = document.createElement("h2");
  heading.id = "info-dialog-title";
  heading.textContent = "ACCESS DENIED";

  const message = document.createElement("p");
  message.className = "mono";
  message.textContent = "COMING SOON";

  const closeButton = document.createElement("button");
  closeButton.className = "btn sm";
  closeButton.type = "button";
  closeButton.textContent = "CLOSE";
  closeButton.addEventListener("click", () => dialog.close());

  dialog.append(heading, message, closeButton);
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) {
      dialog.close();
    }
  });
  document.body.append(dialog);

  return () => {
    dialog.showModal();
    closeButton.focus();
  };
}
