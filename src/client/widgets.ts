import { Container, Graphics, type Text } from "pixi.js";
import { audio } from "./sound.js";
import { COLORS, frame, label } from "./theme.js";

/** `width` is where its lines break, 300 unless it's a long one. */
export interface Tip { title: string; text: string; width?: number; }

/** One tooltip for the whole game: rules live here, so screens stay short. */
export function createTooltip(layer: Container, bounds: () => { width: number; height: number }) {
  const root = new Container({ visible: false, eventMode: "none" });
  const back = new Graphics();
  const title = label("", 19, { fill: COLORS.lamp, fontWeight: "800" });
  const body = label("", 16, { fontWeight: "600", wordWrap: true, wordWrapWidth: 300, lineHeight: 22 });
  title.position.set(16, 12);
  body.position.set(16, 40);
  root.addChild(back, title, body);
  layer.addChild(root);
  let owner: Container | null = null;
  /** Opened with a tap: it stays until the next one. */
  let pinned = false;

  const hide = () => { owner = null; pinned = false; root.visible = false; };
  addEventListener("pointerdown", () => { if (pinned) { hide(); } }, true);
  return {
    /** With a finger it shows while you hold it. With `tap`, a tap leaves it open. */
    attach(target: Container, tip: () => Tip | null, tap = false) {
      target.eventMode = "static";
      target.on("pointerover", () => {
        const content = tip();
        if (!content) { return; }
        owner = target;
        title.text = content.title;
        body.style.wordWrapWidth = content.width ?? 300;
        body.text = content.text;
        const width = Math.max(title.width, body.width) + 32;
        const height = body.height + 54;
        frame(back.clear(), 0, 0, width, height, 14, { alpha: 0.97 });
        const box = target.getBounds();
        const topLeft = layer.toLocal({ x: box.x, y: box.y });
        const bottomRight = layer.toLocal({ x: box.x + box.width, y: box.y + box.height });
        const { width: w } = bounds();
        const below = topLeft.y - height - 10 < 8;
        root.position.set(
          Math.max(12, Math.min(w - width - 12, (topLeft.x + bottomRight.x - width) / 2)),
          below ? bottomRight.y + 10 : topLeft.y - height - 10,
        );
        root.visible = true;
      });
      target.on("pointerout", () => { if (owner === target && !pinned) { hide(); } });
      if (tap) { target.on("pointertap", (e) => { pinned = e.pointerType === "touch" && owner === target; }); }
    },
    hide,
    /** A long one is open, which covers part of the table. */
    covers: () => root.visible && body.style.wordWrapWidth > 300,
  };
}
export type Tooltip = ReturnType<typeof createTooltip>;

/** Primary is the one thing to do on a screen. Everything else is quiet. */
export type ButtonKind = "primary" | "quiet";

export class Button extends Container {
  private back = new Graphics();
  private text: Text;
  private hovered = false;
  private kind: ButtonKind;
  enabled = true;

  constructor(text: string, private w: number, private h: number, kind: ButtonKind, onPress: () => void) {
    super();
    this.kind = kind;
    this.text = label(text, kind === "primary" ? h * 0.42 : h * 0.38, { fontWeight: "800" });
    this.text.anchor.set(0.5);
    this.text.position.set(w / 2, h / 2);
    this.addChild(this.back, this.text);
    this.eventMode = "static";
    this.on("pointerover", () => { this.hovered = true; this.redraw(); if (this.enabled) { audio.play("hover"); } });
    this.on("pointerout", () => { this.hovered = false; this.redraw(); });
    this.on("pointerdown", (e) => e.stopPropagation());
    this.on("pointertap", () => { audio.play(this.enabled ? "click" : "error"); if (this.enabled) { onPress(); } });
    this.fit();
    this.redraw();
  }

  private fit() {
    this.text.scale.set(1);
    this.text.scale.set(Math.min(1, (this.w - 28) / this.text.width));
  }

  resize(width: number) {
    if (this.w === width) { return; }
    this.w = width;
    this.text.x = width / 2;
    this.fit();
    this.redraw();
  }

  set(text: string, enabled = true, kind = this.kind) {
    if (this.text.text === text && this.enabled === enabled && this.kind === kind) { return; }
    this.text.text = text;
    this.fit();
    this.enabled = enabled;
    this.kind = kind;
    this.redraw();
  }

  private redraw() {
    const { back, w, h, enabled, hovered } = this;
    const primary = this.kind === "primary" && enabled;
    this.cursor = enabled ? "pointer" : "default";
    this.text.style.fill = primary ? COLORS.ink : enabled ? COLORS.text : COLORS.muted;
    back.clear();
    const r = h * 0.28;
    if (primary) {
      // a lamp that's on: a soft glow around it, a deep edge below, and light along the top
      for (const [out, alpha] of [[9, 0.05], [5, 0.09], [2, 0.16]]) { back.roundRect(-out, -out + 2, w + out * 2, h + out * 2, r + out).fill({ color: COLORS.lamp, alpha: hovered ? alpha * 1.8 : alpha }); }
      back.roundRect(0, 3, w, h, r).fill(COLORS.lampDeep);
      back.roundRect(0, hovered ? 1 : 0, w, h, r).fill(hovered ? COLORS.lampLight : COLORS.lamp);
      back.roundRect(2, hovered ? 3 : 2, w - 4, h * 0.42, r - 2).fill({ color: 0xffffff, alpha: 0.16 });
    } else {
      frame(back, 0, 0, w, h, r, { alpha: 0.88, fill: hovered && enabled ? COLORS.hover : COLORS.panel, line: hovered && enabled ? COLORS.violet : COLORS.line });
    }
  }
}

/** Opens the volumes. */
export function soundButton(size: number, onPress: () => void): Button {
  const button = new Button("", size, size, "quiet", onPress);
  button.addChild(new Graphics({ x: size / 2 - 2, y: size / 2 }).poly([-11, -4, -6, -4, 0, -10, 0, 10, -6, 4, -11, 4]).fill(COLORS.text)
    .arc(1, 0, 6, -0.9, 0.9).stroke({ width: 2.5, color: COLORS.text, cap: "round" })
    .moveTo(1 + 11 * Math.cos(0.9), -11 * Math.sin(0.9)).arc(1, 0, 11, -0.9, 0.9).stroke({ width: 2.5, color: COLORS.text, cap: "round" }));
  return button;
}

/** Something to pick, on a panel: dark, or lit in its own color (`on`) once it's picked. */
export function tile(g: Graphics, x: number, y: number, width: number, height: number, radius: number, on: number | null, hovered = false): Graphics {
  if (on === null) { return frame(g, x, y, width, height, radius, { fill: hovered ? COLORS.hover : COLORS.inset, alpha: 0.92 }); }
  for (const [out, alpha] of [[7, 0.07], [3, 0.14]]) { g.roundRect(x - out, y - out, width + out * 2, height + out * 2, radius + out).fill({ color: on, alpha }); }
  return frame(g, x, y, width, height, radius, { fill: COLORS.inset, line: on, width: 2.5, alpha: 1 }).roundRect(x, y, width, height, radius).fill({ color: on, alpha: 0.2 });
}

export function panel(width: number, height: number): Graphics {
  return frame(new Graphics(), 0, 0, width, height, 24, { alpha: 0.92 });
}
