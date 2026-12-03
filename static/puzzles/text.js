import { addPrompt, textAnswer } from "./common.js?v=48";

export function render(root, puzzle, submit) {
  addPrompt(root, puzzle);
  textAnswer(root, submit);
}
