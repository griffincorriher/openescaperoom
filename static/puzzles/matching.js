import { addPrompt, element } from "./common.js?v=48";

export function render(root, puzzle, submit) {
  addPrompt(root, puzzle);
  const form = document.createElement("form");
  const rows = [];
  const choices = [...puzzle.right];
  const selections = new Set();
  const heading = element("h3", "Match each item");
  const list = element("ol", undefined, "matching-list");

  // Each right-hand item may be used once. Choosing an item already used by
  // another row swaps the two rows' choices, so players can always rearrange
  // their answers even after every row is filled.
  const previousValues = new Map();
  const updateChoices = (changed) => {
    const chosen = changed.value;
    const previous = previousValues.get(changed) || "";
    if (chosen) {
      for (const other of rows) {
        if (other !== changed && other.value === chosen) {
          other.value = previous;
          previousValues.set(other, previous);
        }
      }
    }
    previousValues.set(changed, chosen);
    selections.clear();
    for (const select of rows) {
      if (select.value) {
        selections.add(select.value);
      }
    }
  };

  for (const [index, item] of puzzle.left.entries()) {
    const row = element("li", undefined, "matching-row");
    const label = element("label", item);
    const select = document.createElement("select");
    select.required = true;
    select.setAttribute("aria-label", `Match for ${item}`);
    const placeholder = element("option", "Choose a match");
    placeholder.value = "";
    placeholder.disabled = true;
    placeholder.selected = true;
    select.append(placeholder);
    for (const choice of choices) {
      const option = element("option", choice);
      option.value = choice;
      select.append(option);
    }
    label.htmlFor = `matching-answer-${index}`;
    select.id = `matching-answer-${index}`;
    rows.push(select);
    select.addEventListener("change", () => updateChoices(select));
    row.append(label, select);
    list.append(row);
  }

  const button = element("button", "Check matches");
  button.type = "submit";
  form.append(heading, list, button);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (form.reportValidity()) {
      submit(rows.map((select) => select.value));
    }
  });
  root.append(form);
}
