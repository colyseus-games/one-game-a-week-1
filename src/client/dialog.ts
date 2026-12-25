import { Container, Graphics } from "pixi.js";
import { COLORS, frame, label } from "./theme.js";
import { Button, type ButtonKind } from "./widgets.js";

export interface Answer { text: string; kind?: ButtonKind; press(): void; }
export interface Question { title: string; text: string; answers: Answer[]; /** Leaves room for a text field under the text. */ field?: boolean; }

const WIDTH = 440, FIELD = 46;

/** A question over everything else, with a button for each answer below each other. The first is what most people want. */
export function createDialog() {
  const root = new Container({ visible: false, eventMode: "static" });
  root.on("pointerdown", (e) => e.stopPropagation());
  root.on("pointerup", (e) => e.stopPropagation());
  root.on("wheel", (e) => e.stopPropagation());
  const dim = new Graphics(), box = new Container(), back = new Graphics(), buttons = new Container();
  const title = label("", 25, { fontWeight: "900", align: "center", wordWrap: true, wordWrapWidth: WIDTH - 48 });
  const text = label("", 17, { fontWeight: "600", fill: COLORS.muted, align: "center", wordWrap: true, wordWrapWidth: WIDTH - 56, lineHeight: 24 });
  for (const each of [title, text]) { each.anchor.set(0.5, 0); each.x = WIDTH / 2; }
  box.addChild(back, title, text, buttons);
  root.addChild(dim, box);
  let size = { width: 1280, height: 720, zoom: 1 }, height = 0, fieldY = 0;

  function place() {
    dim.clear().rect(0, 0, size.width, size.height).fill({ color: COLORS.space, alpha: 0.72 });
    const zoom = Math.min(size.zoom, (size.width - 16) / WIDTH, (size.height - 16) / Math.max(1, height));
    box.scale.set(zoom);
    box.position.set((size.width - WIDTH * zoom) / 2, (size.height - height * zoom) / 2);
  }
  const close = () => { root.visible = false; };
  return {
    root,
    isOpen: () => root.visible,
    close,
    ask(question: Question) {
      title.text = question.title;
      text.text = question.text;
      title.y = 24;
      text.y = title.y + title.height + 8;
      let y = text.y + (question.text ? text.height + 18 : 8);
      fieldY = y;
      if (question.field) { y += FIELD + 18; }
      for (const child of buttons.removeChildren()) { child.destroy({ children: true }); }
      question.answers.forEach(({ text, kind = "quiet", press }) => {
        const tall = kind === "primary" ? 54 : 46;
        const button = new Button(text, WIDTH - 56, tall, kind, () => { close(); press(); });
        button.position.set(28, y);
        buttons.addChild(button);
        y += tall + 12;
      });
      height = y + 14;
      frame(back.clear(), 0, 0, WIDTH, height, 24, { alpha: 1 });
      root.visible = true;
      place();
    },
    layout(width: number, height: number, zoom: number) { size = { width, height, zoom }; place(); },
    /** Where the text field goes, in the dialog's own container. */
    field: () => ({ box, x: 28, y: fieldY, width: WIDTH - 56, height: FIELD }),
  };
}
