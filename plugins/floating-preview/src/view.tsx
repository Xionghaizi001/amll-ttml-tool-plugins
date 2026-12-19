import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { Button, IconButton, Portal, Theme } from "@radix-ui/themes";
import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { fit, type Frame } from "./model";

type Props = { host: TrustedJsHostV0 };

function viewport() {
  const zoom = Number(document.documentElement.style.zoom) || 1;
  return { zoom, w: innerWidth / zoom, h: innerHeight / zoom };
}

export function FloatingPreview({ host }: Props) {
  const [open, setOpen] = useState(false);
  const [frame, setFrame] = useState(() => {
    const { w, h } = viewport();
    return fit({ left: w - 404, top: 128, width: 380, height: 320 }, w, h);
  });
  const drag = useRef<{ x: number; y: number; frame: Frame; resize: boolean } | null>(null);

  useEffect(() => {
    const constrain = () => {
      const { w, h } = viewport();
      setFrame(current => fit(current, w, h));
    };
    const zoom = new MutationObserver(constrain);
    zoom.observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
    window.addEventListener("resize", constrain);
    return () => {
      zoom.disconnect();
      window.removeEventListener("resize", constrain);
    };
  }, []);

  function handle(resize: boolean) {
    return {
      onPointerDown(event: PointerEvent) {
        if (event.button !== 0 || !event.isPrimary) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, y: event.clientY, frame, resize };
      },
      onPointerMove(event: PointerEvent) {
        const start = drag.current;
        if (!start || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
        const { w, h, zoom } = viewport();
        const dx = (event.clientX - start.x) / zoom;
        const dy = (event.clientY - start.y) / zoom;
        const f = start.frame;
        setFrame(fit(start.resize ? {
          ...f, width: Math.min(w - f.left, f.width + dx), height: Math.min(h - f.top, f.height + dy),
        } : { ...f, left: f.left + dx, top: f.top + dy }, w, h));
      },
      onLostPointerCapture() { drag.current = null; },
    };
  }

  return <>
    {/* Keep the slot mounted while the host owns the player so it can return here. */}
    <style>{`
      [data-slot="app-root"]:has([data-slot="preview"]) .floating-preview-toggle,
      .floating-preview-window:not(:has(> .floating-preview-content > * > *)) {
        display: none;
      }
      .floating-preview-window { display: flex; }
    `}</style>
    <IconButton className="floating-preview-toggle" size="1" variant={open ? "soft" : "ghost"} color={open ? undefined : "gray"}
      aria-label="歌词预览浮窗" title="歌词预览浮窗" aria-pressed={open}
      onClick={() => setOpen(!open)}>
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
        <rect x="2" y="4" width="20" height="16" rx="3" />
        <rect x="11" y="11" width="8" height="6" rx="1" fill="currentColor" />
      </svg>
    </IconButton>
    {open && <Portal><Theme asChild>
      <section className="floating-preview-window" aria-label="歌词预览" style={{
        ...frame, position: "fixed", zIndex: 50, minHeight: 0, boxSizing: "border-box",
        flexDirection: "column", overflow: "hidden", isolation: "isolate",
        background: "var(--color-panel-solid)", border: "1px solid var(--gray-a6)",
        borderRadius: "var(--radius-4)", boxShadow: "var(--shadow-5)",
      }}>
        <header style={{ display: "flex", alignItems: "center", gap: 12, paddingRight: 12,
          borderBottom: "1px solid var(--gray-a4)" }}>
          <div {...handle(false)} style={{ flex: 1, cursor: "move", touchAction: "none",
            padding: "8px 12px", fontSize: 13, fontWeight: 500, userSelect: "none" }}>歌词预览</div>
          <Button size="1" variant="soft" onClick={() => void host.commands.execute("switchPreviewMode")}>全屏</Button>
          <IconButton size="1" variant="ghost" color="gray" aria-label="关闭浮窗" onClick={() => setOpen(false)}>✕</IconButton>
        </header>
        <div className="floating-preview-content" style={{ flex: 1, minHeight: 0, isolation: "isolate",
          "--amll-lp-font-size": Math.max(14, Math.min(frame.width / 16, frame.height / 12)) + "px",
        } as CSSProperties}>
          <host.views.Preview />
        </div>
        <div {...handle(true)} title="调整大小" style={{ position: "absolute", right: 0, bottom: 0,
          width: 22, height: 22, cursor: "nwse-resize", touchAction: "none", color: "var(--gray-10)" }}>
          <svg width="22" height="22" aria-hidden><path d="M6 17L17 6M12 17L17 12" stroke="currentColor" strokeWidth="2" /></svg>
        </div>
      </section>
    </Theme></Portal>}
  </>;
}
