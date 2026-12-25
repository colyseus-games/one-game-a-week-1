interface Options { id: string; type: string; most: number; hint: string; about: string; escaped(): void; entered?(): void; }

/**
 * A text field over the canvas. Like the chat it's a real page element, so phone keyboards and other alphabets work.
 * `changed` gets what's typed, every time it changes, and `left` is called when you stop writing.
 */
function createField({ id, type, most, hint, about, escaped, entered }: Options, changed: (text: string) => void, left: () => void) {
  const input = document.createElement("input");
  input.id = id;
  input.className = "field";
  input.type = type;
  input.maxLength = most;
  input.placeholder = hint;
  input.setAttribute("aria-label", about);
  input.autocomplete = "off";
  input.spellcheck = false;
  input.enterKeyHint = type === "search" ? "search" : "done";
  input.hidden = true;
  document.body.append(input);
  let placed = "";
  input.addEventListener("input", () => changed(input.value));
  input.addEventListener("blur", left);
  input.addEventListener("keyup", (e) => e.stopPropagation());
  input.addEventListener("keydown", (e) => {
    e.stopPropagation(); // letters here don't walk or turn pages, and Space doesn't close the screen
    if (e.isComposing) { return; }
    if (e.key === "Enter") { input.blur(); entered?.(); }
    if (e.key === "Escape") { e.preventDefault(); escaped(); }
  });
  return {
    set(text: string) { if (input.value !== text) { input.value = text; } },
    empty: () => input.value === "",
    leave() { input.blur(); },
    focus() { input.focus(); input.select(); },
    writes: () => document.activeElement === input,
    show(on: boolean) { if (input.hidden === on) { input.hidden = !on; } },
    /** Where it goes, in CSS pixels. */
    place(left: number, top: number, width: number, height: number) {
      const key = [left, top, width, height].map(Math.round).join();
      if (key === placed) { return; }
      placed = key;
      Object.assign(input.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`, fontSize: `${Math.max(16, height * 0.42)}px`, borderRadius: `${height * 0.25}px` });
    },
  };
}

/** Looks for cards. Escape first empties it, then leaves it. */
export function createSearchField(changed: (text: string) => void, left: () => void) {
  const field = createField({
    id: "search", type: "search", most: 40, hint: "Search cards", about: "Search cards by name, type, rarity or text",
    escaped() { if (field.empty()) { field.leave(); } else { field.set(""); changed(""); } },
  }, changed, left);
  return field;
}

/** The name of a deck. `entered` is Enter. */
export function createNameField(most: number, changed: (text: string) => void, left: () => void, entered: () => void) {
  const field = createField({ id: "deck-name", type: "text", most, hint: "Name of the deck", about: "Name of the deck", entered, escaped: () => field.leave() }, changed, left);
  return field;
}
